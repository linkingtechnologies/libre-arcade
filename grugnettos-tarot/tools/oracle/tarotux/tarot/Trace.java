// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
package tarotux.tarot;

import java.io.PrintStream;
import java.lang.reflect.Field;
import java.util.*;
import javax.swing.JLabel;
import tarotux.TaroTux;
import tarotux.tarot.ai.ComputerPlayer;
import tarotux.tarot.ai.Informations;
import tarotux.tarot.cards.*;

/* Drives TaroTux 0.5.1's own computer players without the window and writes one JSON line per
   deal: the cards dealt and every decision. The order of the calls follows SinglePlayerGame.run().
   The four players of a session live through all its deals, as in the game. Illegal cards are
   accepted, as TaroTux accepts them.
   Usage: Trace <sessions> <deals per session> [first session] */
public class Trace extends Game {
    /* Hand.getRandom() is compiled to draw from here instead of a new unseeded Random. */
    public static Random random;

    private final IdentityHashMap<Card, Integer> index = new IdentityHashMap<Card, Integer>();
    private ComputerPlayer[] seats;

    void reorganizePlayers(Player first) {   /* SinglePlayerGame's, copied */
        if (first.getTurnToPlay() != TaroTux.FIRST) {
            int difference = TaroTux.FIRST - first.getTurnToPlay();
            Player[] next = new Player[4];
            try {
                for (int i = 0; i < 4; i++) {
                    int turn = (players[i].getTurnToPlay() + difference) % 4;
                    if (turn < 0) turn += 4;
                    players[i].setTurnToPlay(turn);
                    next[turn] = players[i];
                }
            } catch (Exception e) { throw new RuntimeException(e); }
            players = next;
        }
    }
    void displayNames() { }
    void displayAvatars() { }
    void undisplayChienFrame() { }

    private String list(CardsArray array, int length) {
        StringBuilder out = new StringBuilder("[");
        for (int i = 0; i < length; i++) out.append(i > 0 ? "," : "").append(index.get(array.getCard(i)));
        return out.append(']').toString();
    }

    private void newSession() throws Exception {
        seats = new ComputerPlayer[4];
        for (int i = 0; i < 4; i++) seats[i] = new ComputerPlayer("p" + i, i, i, new JLabel());
    }

    private String deal(int session, int number) throws Exception {
        long seed = session * 1000L + number;
        random = new Random(seed + 1000003L);

        /* Cards.deal with a seed */
        for (int i = 0; i < 78; i++) cards.getCard(i).setState(TaroTux.NON_DEALED);
        List<Integer> order = new ArrayList<Integer>();
        for (int i = 0; i < 78; i++) order.add(i);
        Collections.shuffle(order, new Random(seed));
        int k = 0;
        chien = new Chien();
        for (int i = 0; i < 4; i++)
            for (int j = 0; j < 18; j++) {
                Card c = cards.getCard(order.get(k++));
                seats[i].getHand().setCard(j, c);
                c.setOwner(seats[i]);
                c.setState(TaroTux.IN_HAND);
            }
        for (int i = 0; i < 6; i++) { Card c = cards.getCard(order.get(k++)); chien.setCard(i, c); c.setState(TaroTux.TO_DOG); }
        for (int i = 0; i < 4; i++) seats[i].getHand().sort(18);
        chien.sort(6);

        int first = number % 4;
        players = new Player[4];
        for (int i = 0; i < 4; i++) { players[i] = seats[(first + i) % 4]; players[i].setTurnToPlay(i); }
        tricks = new Trick[18];
        for (int i = 0; i < 18; i++) tricks[i] = new Trick();
        informations = new Informations();

        StringBuilder out = new StringBuilder();
        out.append("{\"session\":").append(session).append(",\"deal\":").append(number)
           .append(",\"rng\":").append(seed + 1000003L).append(",\"first\":").append(first).append(",\"hands\":[");
        for (int i = 0; i < 4; i++) out.append(i > 0 ? "," : "").append(list(seats[i].getHand(), 18));
        out.append("],\"dog\":").append(list(chien, 6)).append(",\"bids\":[");

        taker = players[0];
        int best = TaroTux.PASS;
        for (int j = 0; j < 4; j++) {
            int bid = players[j].chooseContract();
            out.append(j > 0 ? "," : "").append(bid);
            if (bid > best) { best = bid; taker = players[j]; }
        }
        out.append(']');
        if (best == TaroTux.PASS) return out.append(",\"contract\":0}").toString();

        taker.getScore().setContract(best);
        taker.setAttacker(true);
        out.append(",\"contract\":").append(best).append(",\"taker\":").append(taker.getOrientation());
        if (taker.getScore().showChien()) {
            taker.manageChien(chien);
            out.append(",\"discard\":").append(list(taker.getScore().getEcart(), 6));
        }
        taker.chooseStrategy();

        StringBuilder leaders = new StringBuilder(), plays = new StringBuilder();
        for (int i = 0; i < 18; i++) {
            leaders.append(i > 0 ? "," : "").append(players[0].getOrientation());
            for (int j = 0; j < 4; j++) {
                Card card = players[j].playCard(i, j, this);
                card.setState(TaroTux.PLAYED);
                tricks[i].setCard(j, card);
            }
            plays.append(i > 0 ? "," : "").append(list(tricks[i], 4));
            Player winner = tricks[i].getMaster();
            reorganizePlayers(winner);
            informations.update(tricks[i]);
        }
        taker.resetScore();
        return out.append(",\"leaders\":[").append(leaders).append("],\"tricks\":[").append(plays).append("]}").toString();
    }

    public static void main(String[] args) throws Exception {
        int sessions = Integer.parseInt(args[0]), deals = Integer.parseInt(args[1]);
        int from = args.length > 2 ? Integer.parseInt(args[2]) : 0;
        Field messages = TaroTux.class.getDeclaredField("messages");
        messages.setAccessible(true);
        messages.set(null, ResourceBundle.getBundle("tarotux.MsgBundle", Locale.ENGLISH));
        PrintStream out = System.out;
        System.setOut(new PrintStream(new java.io.OutputStream() { public void write(int b) { } }));

        Trace trace = new Trace();
        trace.cards = new Cards();
        for (int i = 0; i < 78; i++) trace.index.put(trace.cards.getCard(i), i);
        for (int s = from; s < from + sessions; s++) {
            trace.newSession();
            for (int d = 0; d < deals; d++) out.println(trace.deal(s, d));
        }
        out.flush();
    }
}
