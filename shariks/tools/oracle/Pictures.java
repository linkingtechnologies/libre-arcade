// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Draws with the unmodified original Renderer: the same key script as Oracle,
// saving chosen frames as PNG, and the tinted, scaled sprites as raw RGBA.
package com.games1729.shariks;

import java.awt.Color;
import java.awt.Component;
import java.awt.Graphics2D;
import java.awt.GraphicsConfiguration;
import java.awt.Image;
import java.awt.RenderingHints;
import java.awt.event.KeyEvent;
import java.awt.image.BufferedImage;
import java.awt.image.PixelGrabber;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import javax.imageio.ImageIO;

public class Pictures {
    static Game game;
    static String out;

    static void save(String name, String message) throws Exception {
        BufferedImage image = new BufferedImage(780, 546, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        g.addRenderingHints(new RenderingHints(RenderingHints.KEY_ANTIALIASING,
                RenderingHints.VALUE_ANTIALIAS_ON));
        game.renderer.setMessage(message);
        game.renderer.render(g);
        g.dispose();
        ImageIO.write(image, "png", new File(out, name + ".png"));
    }

    static void sprite(String name, Image source, float radius, Color color) throws Exception {
        int size = (int) (2 * radius * game.field.getScale());
        Image scaled = game.renderer.scale(source, null, size, size, new PlayerColorFilter(color));
        int[] pixels = new int[size * size];
        new PixelGrabber(scaled, 0, 0, size, size, pixels, 0, size).grabPixels();
        OutputStream stream = new FileOutputStream(new File(out, name + ".rgba"));
        for (int p : pixels) {
            boolean empty = (p >>> 24) == 0;
            stream.write(empty ? 0 : p >> 16);
            stream.write(empty ? 0 : p >> 8);
            stream.write(empty ? 0 : p);
            stream.write(p >>> 24);
        }
        stream.close();
    }

    // Arguments: resource file, output folder, frames to save. Input as Oracle.
    public static void main(String[] args) throws Exception {
        out = args[1];
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        String[] head = in.readLine().split(" ");
        Game.random.setSeed(Long.parseLong(head[0]));
        Oracle.mathRandom().setSeed(Long.parseLong(head[1]));
        int count = Integer.parseInt(head[2]);
        List<String[]> keys = new ArrayList<String[]>();
        for (String line = in.readLine(); line != null; line = in.readLine()) {
            keys.add(line.split(" "));
        }

        final GraphicsConfiguration gc = new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB)
                .createGraphics().getDeviceConfiguration();
        Component component = new Component() {
            public GraphicsConfiguration getGraphicsConfiguration() {
                return gc;
            }
        };
        component.setSize(780, 546);
        game = new Game(component, null);
        game.skin.load(new FileInputStream(args[0]));

        Color[] colors = {Color.GREEN, Color.BLUE, Color.RED, Color.BLACK};
        int[][] sets = {{0}, {0, 3}, {0, 1, 3}, {0, 1, 2, 3}};
        Player[] players = new Player[count];
        for (int i = 0; i < count; i++) {
            players[i] = new Keyboarder(game.field, colors[i], "p" + i, sets[count - 1][i]);
        }
        game.field.start(players);

        int next = 0;
        int frame = 0;
        for (int i = 2; i < args.length; i++) {
            for (int until = Integer.parseInt(args[i]); frame <= until; frame++) {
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
                game.field.update(16666666L);
            }
            save("frame" + args[i], null);
        }
        save("pause", "*** Pause ***");
        save("menu", "Shariks 0.3.0            \n            www.games1729.com\n \n"
                + "> Single Player <\nTwo Players\nThree Players\nFour Players");

        Color[] all = {Color.WHITE, Color.GREEN, Color.BLUE, Color.RED, Color.BLACK};
        String[] names = {"white", "green", "blue", "red", "black"};
        for (int c = 0; c < all.length; c++) {
            for (int o = 0; o < 8; o++) {
                sprite("player" + o + names[c], game.skin.getHeadImage(o), Player.RADIUS, all[c]);
            }
            sprite("tail0" + names[c], game.skin.getTailImage(), TailSharik.RADIUS, all[c]);
            sprite("crazy0" + names[c], game.skin.getCrazyImage(), CrazySharik.RADIUS, all[c]);
        }
        java.awt.FontMetrics fm = new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB).createGraphics()
                .getFontMetrics(new java.awt.Font("SansSerif", java.awt.Font.BOLD, 24));
        System.out.println("height " + fm.getHeight() + " ascent " + fm.getAscent());
        System.exit(0);
    }
}
