// SPDX-License-Identifier: GPL-3.0-or-later
// Test tooling: runs the UNMODIFIED Graph Game 1.1a classes headless and
// prints what they do, one JSON object per line. It sits in the original
// package to reach package-private members, and uses reflection only to seed
// Math.random, to call private methods and to set private fields.

package kryshen.graphg;

import java.awt.Container;
import java.awt.event.MouseEvent;
import java.io.OutputStream;
import java.io.PrintStream;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

public class OracleHarness {
    private static PrintStream out;

    // The computer player without its thread: run() is called directly.
    static class SyncComputer extends ComputerPlayer {
        SyncComputer(String name, int player, GraphCanvas canvas) {
            super(name, player, canvas);
        }
        protected void move() {}
    }

    private static Object get(Class<?> type, Object target, String name) throws Exception {
        Field field = type.getDeclaredField(name);
        field.setAccessible(true);
        return field.get(target);
    }

    private static void set(Class<?> type, Object target, String name, Object value) throws Exception {
        Field field = type.getDeclaredField(name);
        field.setAccessible(true);
        field.set(target, value);
    }

    private static void seedMathRandom(long seed) throws Exception {
        Class<?> holder = Class.forName("java.lang.Math$RandomNumberGeneratorHolder");
        ((Random) get(holder, null, "randomNumberGenerator")).setSeed(seed);
    }

    private static Graph generate(long seed, int level) throws Exception {
        int[][] presets = {{3, 3}, {3, 4}, {3, 5}, {4, 6}, {4, 7}};
        seedMathRandom(seed);
        GraphGenerator generator = new GraphGenerator();
        generator.minEdgesForNode = presets[level - 1][0];
        generator.maxEdgesForNode = presets[level - 1][1];
        return generator.generateGraph();
    }

    private static List<Edge> edgesOf(Graph graph) {
        List<Edge> list = new ArrayList<Edge>();
        for (Object edge : graph.edges) list.add((Edge) edge);
        return list;
    }

    // Identity lookup: Edge.equals compares ends.
    private static int indexOf(List<Edge> list, Object edge) {
        for (int i = 0; i < list.size(); i++) if (list.get(i) == edge) return i;
        return -1;
    }

    private static int nodeIndex(Graph graph, Node node) {
        for (int i = 0; i < graph.nodes.size(); i++) if (graph.nodes.elementAt(i) == node) return i;
        return -1;
    }

    private static String graphJson(Graph graph) {
        StringBuilder s = new StringBuilder("\"nodes\":[");
        for (int i = 0; i < graph.nodes.size(); i++) {
            Node node = (Node) graph.nodes.elementAt(i);
            s.append(i == 0 ? "" : ",").append(node.x).append(',').append(node.y);
        }
        s.append("],\"edges\":[");
        for (int i = 0; i < graph.edges.size(); i++) {
            Edge edge = (Edge) graph.edges.elementAt(i);
            s.append(i == 0 ? "" : ",").append(nodeIndex(graph, edge.node1))
             .append(',').append(nodeIndex(graph, edge.node2));
        }
        s.append("],\"start\":").append(nodeIndex(graph, graph.start));
        s.append(",\"finish\":").append(nodeIndex(graph, graph.finish));
        return s.toString();
    }

    private static String pathJson(Graph graph, List<Edge> all) {
        Path path = graph.shortestPath(graph.start.multiNode, graph.finish.multiNode);
        if (path == null) return "null";
        StringBuilder s = new StringBuilder("[");
        for (int i = 0; i < path.size(); i++) {
            s.append(i == 0 ? "" : ",").append(indexOf(all, path.elementAt(i)));
        }
        return s.append(']').toString();
    }

    // Every non-zero edge value as [edge index, raw float bits, ...].
    private static String valuesJson(List<Edge> all) {
        StringBuilder s = new StringBuilder("[");
        for (int i = 0; i < all.size(); i++) {
            if (all.get(i).value != 0f) {
                s.append(s.length() == 1 ? "" : ",").append(i).append(',')
                 .append(Float.floatToRawIntBits(all.get(i).value));
            }
        }
        return s.append(']').toString();
    }

    // Plays one turn with the original player classes; returns the edge index.
    private static int computerTurn(SyncComputer player, Graph graph, List<Edge> all) throws Exception {
        List<Edge> before = edgesOf(graph);
        boolean[] shorted = new boolean[all.size()];
        for (int i = 0; i < all.size(); i++) shorted[i] = all.get(i).shorted;
        for (Edge edge : all) edge.value = 0f;

        set(ComputerPlayer.class, player, "thread", Thread.currentThread());
        Thread.currentThread().interrupt(); // skips the 50 ms pause in nextTurn
        player.run();
        Thread.interrupted();

        for (Edge edge : before) {
            int i = indexOf(all, edge);
            if (indexOf(edgesOf(graph), edge) < 0 || edge.shorted != shorted[i]) return i;
        }
        throw new IllegalStateException("the computer player changed nothing");
    }

    // Styles: 0 computer against computer, 1 random CUT, 2 random SHORT.
    private static void game(long seed, int level, int style) throws Exception {
        Graph graph = generate(seed, level);
        List<Edge> all = edgesOf(graph);
        Game game = new Game();
        game.container = new Container() {};
        GraphCanvas canvas = new GraphCanvas(game);
        canvas.graph = graph;

        Player shortPlayer = style == 2
            ? new HumanPlayer("Short", Player.SHORT, canvas)
            : new SyncComputer("Short", Player.SHORT, canvas);
        Player cutPlayer = style == 1
            ? new HumanPlayer("Cut", Player.CUT, canvas)
            : new SyncComputer("Cut", Player.CUT, canvas);
        set(GraphCanvas.class, canvas, "player1", shortPlayer);
        set(GraphCanvas.class, canvas, "player2", cutPlayer);

        Random human = new Random(seed * 31 + 7);
        StringBuilder s = new StringBuilder("{\"seed\":" + seed + ",\"level\":" + level
            + ",\"style\":" + style + "," + graphJson(graph) + ",\"moves\":[");
        Player current = shortPlayer;
        current.play();
        for (int move = 0; get(GraphCanvas.class, canvas, "message") == null; move++) {
            if (move > 1000) throw new IllegalStateException("game does not end");
            int index;
            String values = "null";
            if (current instanceof SyncComputer) {
                index = computerTurn((SyncComputer) current, graph, all);
                values = valuesJson(all);
            } else {
                List<Edge> legal = new ArrayList<Edge>();
                for (Edge edge : edgesOf(graph)) if (!edge.shorted) legal.add(edge);
                Edge chosen = legal.get(human.nextInt(legal.size()));
                index = indexOf(all, chosen);
                canvas.selectedEdge = chosen;
                Thread.currentThread().interrupt();
                ((HumanPlayer) current).mousePressed(null);
                Thread.interrupted();
            }
            String message = (String) get(GraphCanvas.class, canvas, "message");
            int winner = message == null ? 0 : message.contains("Short wins") ? Player.SHORT : Player.CUT;
            s.append(move == 0 ? "" : ",").append("{\"edge\":").append(index)
             .append(",\"values\":").append(values)
             .append(",\"path\":").append(pathJson(graph, all))
             .append(",\"winner\":").append(winner).append('}');
            current = current == shortPlayer ? cutPlayer : shortPlayer;
        }
        out.println(s.append("]}"));
    }

    // Small arbitrary graphs (not planar), with some edges already contracted.
    private static void synthetic(long seed) throws Exception {
        Random r = new Random(seed);
        Graph graph = new Graph();
        int n = 4 + r.nextInt(9);
        for (int i = 0; i < n; i++) graph.addNode(new Node(i * 7, r.nextInt(90), graph));
        graph.start = (Node) graph.nodes.elementAt(0);
        graph.finish = (Node) graph.nodes.elementAt(n - 1);
        int wanted = n + r.nextInt(2 * n);
        for (int i = 0; i < wanted; i++) {
            int a = r.nextInt(n), b = r.nextInt(n);
            if (a != b) {
                graph.addEdge(new Edge((Node) graph.nodes.elementAt(a), (Node) graph.nodes.elementAt(b)));
            }
        }
        List<Edge> all = edgesOf(graph);
        String graphText = graphJson(graph);
        StringBuilder shorted = new StringBuilder("[");
        for (int i = r.nextInt(4); i > 0 && !all.isEmpty(); i--) {
            int index = r.nextInt(all.size());
            all.get(index).shorten();
            shorted.append(shorted.length() == 1 ? "" : ",").append(index);
        }
        shorted.append(']');
        if (graph.start.multiNode == graph.finish.multiNode
                || graph.shortestPath(graph.start.multiNode, graph.finish.multiNode) == null) {
            return;
        }
        GraphCanvas canvas = new GraphCanvas(null);
        canvas.graph = graph;
        ComputerPlayer player = new ComputerPlayer("x", Player.SHORT, canvas);
        Method findEdge = ComputerPlayer.class.getDeclaredMethod("findEdge");
        findEdge.setAccessible(true);
        Object best = findEdge.invoke(player);
        out.println("{\"seed\":" + seed + "," + graphText + ",\"shorted\":" + shorted
            + ",\"choice\":" + indexOf(all, best) + ",\"values\":" + valuesJson(all)
            + ",\"path\":" + pathJson(graph, all) + "}");
    }

    // HumanPlayer.mouseMoved on every point of a 150 x 100 board. The canvas
    // is sized so that one pixel is one graph unit.
    private static void select(long seed, int level) throws Exception {
        Graph graph = generate(seed, level);
        List<Edge> all = edgesOf(graph);
        Random r = new Random(seed);
        StringBuilder shorted = new StringBuilder("[");
        for (int i = 0; i < 12; i++) {
            int index = r.nextInt(all.size());
            all.get(index).shorten();
            shorted.append(i == 0 ? "" : ",").append(index);
        }
        shorted.append(']');
        GraphCanvas canvas = new GraphCanvas(null);
        canvas.graph = graph;
        canvas.setSize(graph.width + 2 * canvas.border, graph.height + 2 * canvas.border);
        HumanPlayer player = new HumanPlayer("x", Player.SHORT, canvas);
        player.play();
        StringBuilder points = new StringBuilder("[");
        for (int y = 0; y <= graph.height; y++) {
            for (int x = 0; x <= graph.width; x++) {
                canvas.selectedEdge = null;
                player.mouseMoved(new MouseEvent(canvas, MouseEvent.MOUSE_MOVED, 0, 0,
                    x + canvas.border, y + canvas.border, 0, false));
                points.append(points.length() == 1 ? "" : ",")
                      .append(canvas.selectedEdge == null ? -1 : indexOf(all, canvas.selectedEdge));
            }
        }
        out.println("{\"seed\":" + seed + ",\"level\":" + level + ",\"shorted\":" + shorted
            + ",\"points\":" + points.append(']') + "}");
    }

    // Edge.crosses and Node.distTo on random segments, small coordinates so
    // that parallel, vertical and touching cases are common.
    private static void geometry(long seed, int count) {
        Random r = new Random(seed);
        StringBuilder s = new StringBuilder("{\"seed\":" + seed + ",\"cases\":[");
        for (int i = 0; i < count; i++) {
            int range = i % 2 == 0 ? 7 : 151;
            int[] c = new int[8];
            for (int j = 0; j < 8; j++) c[j] = r.nextInt(range) - (i % 5 == 0 ? 3 : 0);
            Edge a = new Edge(new Node(c[0], c[1]), new Node(c[2], c[3]));
            Edge b = new Edge(new Node(c[4], c[5]), new Node(c[6], c[7]));
            s.append(i == 0 ? "[" : ",[");
            for (int j = 0; j < 8; j++) s.append(c[j]).append(',');
            s.append(a.crosses(b) ? 1 : 0).append(',').append(a.node1.distTo(a.node2)).append(']');
        }
        out.println(s.append("]}"));
    }

    // Arguments: mode, first seed, count, and a level or a size.
    public static void main(String[] args) throws Exception {
        out = System.out;
        // The original classes print progress; keep it out of the JSON.
        System.setOut(new PrintStream(new OutputStream() {
            public void write(int b) {}
        }));
        String mode = args[0];
        long first = Long.parseLong(args[1]);
        int count = Integer.parseInt(args[2]);
        int extra = args.length > 3 ? Integer.parseInt(args[3]) : 0;

        if (mode.equals("geometry")) {
            geometry(first, count);
            return;
        }
        for (long seed = first; seed < first + count; seed++) {
            int level = extra > 0 ? extra : (int) (seed % 5) + 1;
            if (mode.equals("graphs")) {
                Graph graph = generate(seed, level);
                List<Edge> all = edgesOf(graph);
                out.println("{\"seed\":" + seed + ",\"level\":" + level + "," + graphJson(graph)
                    + ",\"path\":" + pathJson(graph, all) + "}");
            } else if (mode.equals("games")) {
                game(seed, level, (int) (seed / 5 % 3));
            } else if (mode.equals("synthetic")) {
                synthetic(seed);
            } else if (mode.equals("select")) {
                select(seed, level);
            } else {
                throw new IllegalArgumentException(mode);
            }
        }
        out.flush();
        System.exit(0);
    }
}
