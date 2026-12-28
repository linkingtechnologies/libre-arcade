// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Drives the unmodified Shariks 0.3.0 classes: seeds both random generators,
// replays a key script frame by frame and prints the state after every frame.
package com.games1729.shariks;

import java.awt.Component;
import java.awt.event.KeyEvent;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

public class Oracle {
    static Object get(Object target, String name) throws Exception {
        Field field = target.getClass().getDeclaredField(name);
        field.setAccessible(true);
        return field.get(target);
    }

    static Random mathRandom() throws Exception {
        Class<?> holder = Class.forName("java.lang.Math$RandomNumberGeneratorHolder");
        Field field = holder.getDeclaredField("randomNumberGenerator");
        field.setAccessible(true);
        return (Random) field.get(null);
    }

    static String bits(float v) {
        return Integer.toHexString(Float.floatToIntBits(v));
    }

    // Input: "seed placementSeed players frames", then "frame P|R keyCode" lines.
    public static void main(String[] args) throws Exception {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        String[] head = in.readLine().split(" ");
        Game.random.setSeed(Long.parseLong(head[0]));
        mathRandom().setSeed(Long.parseLong(head[1]));
        int count = Integer.parseInt(head[2]);
        int frames = Integer.parseInt(head[3]);
        List<String[]> keys = new ArrayList<String[]>();
        for (String line = in.readLine(); line != null; line = in.readLine()) {
            keys.add(line.split(" "));
        }

        Component component = new Component() { };
        component.setSize(780, 546);
        Game game = new Game(component, null);
        com.games1729.shariks.Field field = game.field;

        java.awt.Color[] colors = {java.awt.Color.GREEN, java.awt.Color.BLUE,
            java.awt.Color.RED, java.awt.Color.BLACK};
        int[][] sets = {{0}, {0, 3}, {0, 1, 3}, {0, 1, 2, 3}};
        Player[] players = new Player[count];
        for (int i = 0; i < count; i++) {
            players[i] = new Keyboarder(field, colors[i], "p" + i, sets[count - 1][i]);
        }
        field.start(players);

        StringBuilder out = new StringBuilder();
        int next = 0;
        for (int frame = 0; frame < frames; frame++) {
            while (next < keys.size() && Integer.parseInt(keys.get(next)[0]) == frame) {
                String[] k = keys.get(next++);
                KeyEvent e = new KeyEvent(component, KeyEvent.KEY_PRESSED, 0L, 0,
                        Integer.parseInt(k[2]), KeyEvent.CHAR_UNDEFINED);
                for (Player p : players) {
                    if (k[1].equals("P")) {
                        ((Keyboarder) p).keyPressed(e);
                    } else {
                        ((Keyboarder) p).keyReleased(e);
                    }
                }
            }
            field.update(16666666L);

            @SuppressWarnings("unchecked")
            List<Sharik> shariks = (List<Sharik>) get(field, "shariks");
            out.append(field.getGameState());
            for (Sharik s : shariks) {
                Sharik link = s instanceof TailSharik ? ((TailSharik) s).link : null;
                int owner = -1;
                for (int i = 0; i < count; i++) {
                    if (s.look == players[i].look) {
                        owner = i;
                    }
                }
                out.append('|').append(bits(s.x)).append(',').append(bits(s.y))
                   .append(',').append(bits(s.vx)).append(',').append(bits(s.vy))
                   .append(',').append(link == null ? -1 : shariks.indexOf(link))
                   .append(',').append(owner);
            }
            out.append('\n');
            if (field.getGameState() != com.games1729.shariks.Field.GAME_RUNNING) {
                break;
            }
        }
        System.out.print(out);
        System.exit(0);
    }
}
