package tarotux.tarot;

import java.io.PrintStream;
import java.lang.reflect.Field;
import java.util.*;
import javax.swing.JLabel;
import tarotux.TaroTux;
import tarotux.tarot.ai.ComputerPlayer;
import tarotux.tarot.ai.Informations;
import tarotux.tarot.cards.*;

/* Drives TaroTux 0.5.1's own classes, unmodified, without its window. The order of the calls
   follows SinglePlayerGame.run(); the deal is seeded. */
public class Rig extends Game {
    static final int MODE_ALL = 0, MODE_RANDOM_DEFENCE = 1, MODE_RANDOM_TAKER = 2;
    static final PrintStream OUT = System.out;
    static final Map<String, Integer> tally = new TreeMap<String, Integer>();
    static void count(String key) { Integer n = tally.get(key); tally.put(key, n == null ? 1 : n + 1); }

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

    static boolean has(List<Card> hand, int color) { for (Card c : hand) if (c.getColor() == color) return true; return false; }

    /* French rules, written independently */
    static boolean legal(List<Card> hand, List<Card> before, Card card) {
        if (card.getColor() == TaroTux.EXCUSE) return true;
        Card led = null; int top = 0;
        for (Card c : before) {
            if (led == null && c.getColor() != TaroTux.EXCUSE) led = c;
            if (c.getColor() == TaroTux.TRUMP && c.getValue() > top) top = c.getValue();
        }
        if (led == null) return true;
        if (led.getColor() != TaroTux.TRUMP && has(hand, led.getColor())) return card.getColor() == led.getColor();
        boolean higher = false;
        for (Card c : hand) if (c.getColor() == TaroTux.TRUMP && c.getValue() > top) higher = true;
        if (has(hand, TaroTux.TRUMP)) return card.getColor() == TaroTux.TRUMP && (!higher || card.getValue() > top);
        return true;
    }

    static String reason(List<Card> hand, List<Card> before, Card card) {
        Card led = null; for (Card c : before) if (c.getColor() != TaroTux.EXCUSE) { led = c; break; }
        boolean excuseLed = !before.isEmpty() && before.get(0).getColor() == TaroTux.EXCUSE;
        String where = excuseLed && before.size() == 1 ? " (after a led Excuse)" : "";
        if (led.getColor() != TaroTux.TRUMP && has(hand, led.getColor())) return "did not follow suit" + where;
        if (card.getColor() != TaroTux.TRUMP) return "did not play a trump" + where;
        return "did not overtrump" + where;
    }

    static List<Card> inHand(Player p) {
        List<Card> list = new ArrayList<Card>();
        for (int i = 0; i < p.getHand().getLength(); i++) {
            Card c = p.getHand().getCard(i);
            if (c != null && c.getState() == TaroTux.IN_HAND) list.add(c);
        }
        return list;
    }

    void deal(Random random) throws Exception {   /* Cards.deal with a seed */
        for (int i = 0; i < 78; i++) cards.getCard(i).setState(TaroTux.NON_DEALED);
        List<Integer> order = new ArrayList<Integer>();
        for (int i = 0; i < 78; i++) order.add(i);
        Collections.shuffle(order, random);
        int k = 0;
        for (int i = 0; i < 4; i++)
            for (int j = 0; j < 18; j++) {
                Card c = cards.getCard(order.get(k++));
                players[i].getHand().setCard(j, c);
                c.setOwner(players[i]);
                c.setState(TaroTux.IN_HAND);
            }
        for (int i = 0; i < 6; i++) { Card c = cards.getCard(order.get(k++)); chien.setCard(i, c); c.setState(TaroTux.TO_DOG); }
        for (int i = 0; i < 4; i++) players[i].getHand().sort(18);
        chien.sort(6);
    }

    /* returns null when everybody passes, otherwise { contract, made (0/1) } */
    int[] hand(Random random, int mode, boolean check) throws Exception {
        players = new Player[4];
        for (int i = 0; i < 4; i++) players[i] = new ComputerPlayer("p" + i, i, i, new JLabel());
        tricks = new Trick[18];
        for (int i = 0; i < 18; i++) tricks[i] = new Trick();
        chien = new Chien();
        informations = new Informations();
        defencePoints = 0;
        deal(random);
        taker = players[0];
        for (int j = 0; j < 4; j++) {
            int bid = players[j].chooseContract();
            if (bid > taker.getScore().getContract()) { taker = players[j]; taker.getScore().setContract(bid); }
            else players[j].getScore().setContract(TaroTux.PASS);
        }
        int contract = taker.getScore().getContract();
        if (contract == TaroTux.PASS) return null;
        taker.setAttacker(true);
        if (taker.getScore().showChien()) {
            taker.manageChien(chien);
            if (check) checkDiscard();
        }
        if (contract == TaroTux.GUARD_WITHOUT) {
            taker.getScore().setEcart(chien);
            for (int i = 0; i < 6; i++) if (chien.getCard(i).isBout()) { count("note: garde sans with an oudler in the dog"); break; }
        }
        taker.chooseStrategy();
        for (int i = 0; i < 18; i++) {
            for (int j = 0; j < 4; j++) {
                Player p = players[j];
                List<Card> held = inHand(p), before = new ArrayList<Card>();
                for (int k = 0; k < j; k++) before.add(tricks[i].getCard(k));
                if (check) checkHumanLimits(p, held, before, i, j);
                boolean random_ = (mode == MODE_RANDOM_DEFENCE && p != taker) || (mode == MODE_RANDOM_TAKER && p == taker);
                Card card;
                if (random_) {
                    List<Card> ok = new ArrayList<Card>();
                    for (Card c : held) if (legal(held, before, c)) ok.add(c);
                    card = ok.get(random.nextInt(ok.size()));
                    card.setState(TaroTux.PLAYED);
                } else card = p.playCard(i, j, this);
                if (check) {
                    count("computer: cards played");
                    if (!held.contains(card)) count("computer: played a card that was not in its hand");
                    else if (!legal(held, before, card))
                        count("computer: illegal, " + reason(held, before, card)
                              + (card.getColor() == TaroTux.TRUMP && card.getValue() == 1 ? " (by playing the Petit)" : ""));
                }
                if (!held.contains(card)) throw new IllegalStateException("card not in hand");
                card.setState(TaroTux.PLAYED);
                tricks[i].setCard(j, card);
            }
            Player winner = tricks[i].getMaster();
            if (check) checkWinner(tricks[i], winner);
            reorganizePlayers(winner);
            informations.update(tricks[i]);
            if (winner.equals(taker)) {
                taker.getScore().addPoints(tricks[i].pointsCount());
                if (tricks[i].getBoutsCount() > 0)
                    taker.getScore().setBoutsCount(taker.getScore().getBoutsCount() + tricks[i].getBoutsCount());
                if (i == 17 && tricks[i].hasPetit()) taker.getScore().setPetitLast(true);
            } else defencePoints += tricks[i].pointsCount();
            if (tricks[i].hasExcuse()) excuse(i, winner);
        }
        if (contract != TaroTux.GUARD_AGAINST) taker.getScore().addChienPoints();
        int gain = (int) taker.getScore().getPoints() - taker.getScore().pointsNeeded();
        return new int[] { contract, gain >= 0 ? 1 : 0 };
    }

    private void excuse(int n, Player winner) throws Exception {   /* SinglePlayerGame.manageExcuse */
        boolean mine = cards.getCard(56).getOwner().equals(taker);
        float move = 0;
        if (winner.equals(taker)) {
            if (n != 17 && !mine) move = -4.5f;
            else if (n == 17 && !taker.getScore().getDeclarations().getChelem() && mine) move = -4.5f;
        } else if (mine) move = 4.5f;
        if (move != 0) {
            taker.getScore().setPoints(taker.getScore().getPoints() + move);
            taker.getScore().setBoutsCount(taker.getScore().getBoutsCount() + (move > 0 ? 1 : -1));
        }
    }

    private void checkWinner(Trick trick, Player winner) {
        Card best = null;
        for (int k = 0; k < 4; k++) {
            Card c = trick.getCard(k);
            if (c.getColor() == TaroTux.EXCUSE) continue;
            if (best == null || (c.getColor() == TaroTux.TRUMP ? best.getColor() != TaroTux.TRUMP || c.getValue() > best.getValue()
                    : c.getColor() == best.getColor() && c.getValue() > best.getValue())) best = c;
        }
        if (best.getOwner() != winner) count("trick: wrong winner");
        if (trick.getCard(0).getColor() == TaroTux.EXCUSE) count("note: tricks led with the Excuse");
    }

    private void checkHumanLimits(Player p, List<Card> held, List<Card> before, int n, int order) throws Exception {
        for (Card c : held) c.getImage().setEnabled(true);
        p.getHand().disableUnplayableCards(order, tricks[n], n);
        boolean refused = false, allowed = false;
        for (Card c : held) {
            boolean enabled = c.getImage().isEnabled(), ok = legal(held, before, c);
            if (enabled && !ok) allowed = true;
            if (!enabled && ok) refused = true;
            c.getImage().setEnabled(true);
        }
        count("human: positions checked");
        if (allowed) count("human: positions where an illegal card can be clicked");
        if (refused) count("human: positions where a legal card is greyed out");
        if (refused) {
            boolean excuseHeld = false; for (Card c : held) excuseHeld |= c.getColor() == TaroTux.EXCUSE;
            Card led = null; for (Card c : before) if (c.getColor() != TaroTux.EXCUSE) { led = c; break; }
            count("human: greyed, " + (excuseHeld && n == 16 ? "17th trick holding the Excuse"
                    : led == null ? "no suit led yet" : led.getColor() == TaroTux.TRUMP ? "trumps led" : "suit led"));
        }
        int clickable = 0;
        p.getHand().disableUnplayableCards(order, tricks[n], n);
        for (Card c : held) { if (c.getImage().isEnabled() && legal(held, before, c)) clickable++; c.getImage().setEnabled(true); }
        if (clickable == 0) count("human: positions with no legal card left to click");
    }

    private void checkDiscard() {
        List<Card> held = inHand(taker);
        Set<Card> distinct = new HashSet<Card>(held);
        Chien ecart = taker.getScore().getEcart();
        Set<Card> thrown = new HashSet<Card>();
        boolean king = false, bout = false, trump = false, twice = false;
        for (int i = 0; i < 6; i++) {
            Card c = ecart.getCard(i);
            if (c == null) { count("discard: fewer than six cards"); return; }
            if (!thrown.add(c)) twice = true;
            if (c.isBout()) bout = true;
            else if (c.getColor() == TaroTux.TRUMP) trump = true;
            else if (c.getValue() == TaroTux.KING) king = true;
        }
        count("discard: made");
        if (king) count("discard: contains a King");
        if (bout) count("discard: contains an oudler");
        if (trump) count("discard: contains a trump");
        if (twice) count("discard: same card twice");
        if (held.size() != 18 || distinct.size() != 18) count("discard: hand is not 18 different cards");
    }

    static void set(Class<?> type, String name, Object target, Object value) throws Exception {
        Field f = type.getDeclaredField(name); f.setAccessible(true); f.set(target, value);
    }

    public static void main(String[] args) throws Exception {
        final int[] progress = new int[1];
        Thread watch = new Thread() {
            public void run() {
                int last = -1;
                while (true) {
                    try { Thread.sleep(20000); } catch (InterruptedException e) { return; }
                    if (progress[0] == last) { OUT.println("STUCK at hand " + last + " " + tally); System.exit(2); }
                    last = progress[0];
                }
            }
        };
        watch.setDaemon(true); watch.start();
        set(TaroTux.class, "messages", null, ResourceBundle.getBundle("tarotux.MsgBundle", Locale.ENGLISH));
        System.setOut(new PrintStream(new java.io.OutputStream() { public void write(int b) { } }));
        /* errors stay visible */
        Rig rig = new Rig();
        rig.cards = new Cards();

        int hands = 20000, played = 0, made = 0;
        Map<Integer, int[]> byContract = new TreeMap<Integer, int[]>();
        for (int h = 0; h < hands; h++) {
            progress[0]++;
            try {
                int[] r = rig.hand(new Random(h), MODE_ALL, true);
                if (r == null) { count("deal: passed out"); continue; }
                played++; made += r[1];
                int[] c = byContract.get(r[0]); if (c == null) byContract.put(r[0], c = new int[2]);
                c[0]++; c[1] += r[1];
            } catch (Throwable e) {
                StackTraceElement at = e.getStackTrace().length > 0 ? e.getStackTrace()[0] : null;
                count("crash: " + e.getClass().getSimpleName() + " at " + at);
            }
        }
        OUT.println("four computer players, " + hands + " deals: " + played + " hands played to the end, contract made in " + made);
        for (Map.Entry<Integer, int[]> e : byContract.entrySet())
            OUT.println("  contract " + e.getKey() + ": " + e.getValue()[0] + " hands, made " + e.getValue()[1]);
        for (Map.Entry<String, Integer> e : tally.entrySet()) OUT.println("  " + e.getKey() + ": " + e.getValue());

        String[] names = { "all computer", "random-card defence", "random-card taker" };
        for (int mode = 0; mode < 3; mode++) {
            int n = 0, won = 0;
            for (int h = 100000; h < 120000; h++) {
                progress[0]++;
                try { int[] r = rig.hand(new Random(h), mode, false); if (r != null) { n++; won += r[1]; } }
                catch (Throwable e) { }
            }
            OUT.println(names[mode] + ": contract made in " + won + " of " + n);
        }
    }
}
