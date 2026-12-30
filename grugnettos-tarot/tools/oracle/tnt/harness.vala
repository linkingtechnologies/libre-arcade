// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the unchanged IAPlayer.vala of reference/tnt, driven line by line. Game.vala draws with Gtk,
// so this stands in for it: it only keeps what the player answers.
//
// A card is colour*100+rank; -1 is a card not yet played.

public class Game : GLib.Object {
	public Player[] players = new Player[4];
	public int taker = 0;
	public int bid = 0;
	public Card? card = null;
	public Hand? dog = null;

	public bool give_bid (Player player, Bid value) { bid = (int) value; return true; }
	public bool give_dog (Player player, Hand? value) { if (value != null) dog = value; return true; }
	public bool give_card (Player player, Card value) { card = value; return true; }
	public void ack_new_game () {}
	public void approve_new_turn (Player player) {}
}

// Player.load names it.
public class GraphicalPlayer : Player {
	public override void receive_hand (Hand hand) {}
	public override void select_bid (Bid max_bid) {}
	public override void receive_dog (Hand dog) {}
	public override void request_new_game () {}
	public override void select_card (int beginner, Card[] cards) {}
	public GraphicalPlayer (Game game, string? name = null) { base (game, name); }
}

static Card card_of (string text) {
	int number = int.parse (text);
	return new Card ((Colour) (number / 100), number % 100);
}

static int number_of (Card card) {
	return (int) card.colour * 100 + card.rank;
}

static Hand hand_of (string[] words, int from, int to) {
	var hand = new Hand ();
	for (int i = from; i < to; i++) hand.add (card_of (words[i]));
	return hand;
}

int main () {
	var game = new Game ();
	Card[] held_before = {};
	string? line;
	while ((line = stdin.read_line ()) != null) {
		string[] words = line.split (" ");
		string op = words[0];
		if (op == "N") {
			for (int i = 0; i < 4; i++) game.players[i] = new IAPlayer (game, "p");
			stdout.printf ("ok\n");
		} else {
			int seat = int.parse (words[1]);
			var player = game.players[seat];
			if (op == "H") {
				player.hand = hand_of (words, 2, words.length);
				stdout.printf ("ok\n");
			} else if (op == "B") {
				player.select_bid ((Bid) int.parse (words[2]));
				stdout.printf ("%d\n", game.bid);
			} else if (op == "D") {
				game.taker = int.parse (words[2]);
				game.dog = null;
				player.receive_dog (hand_of (words, 3, words.length));
				if (game.dog != null) foreach (Card c in game.dog.list) stdout.printf ("%d ", number_of (c));
				stdout.printf ("\n");
			} else if (op == "C") {
				game.taker = int.parse (words[2]);
				Card[] table = new Card[4];
				for (int i = 0; i < 4; i++) table[i] = words[4 + i] == "-1" ? null : card_of (words[4 + i]);
				held_before = {};
				foreach (Card c in player.hand.list) held_before += c;
				player.select_card (int.parse (words[3]), table);
				stdout.printf ("%d\n", number_of (game.card));
			} else if (op == "U") {
				// The referee played another card than the one proposed: give the proposed one back. The same
				// objects are kept, since the player remembers the card it means to lead next.
				var hand = new Hand ();
				foreach (Card c in held_before) if (number_of (c) != int.parse (words[2])) hand.add (c);
				player.hand = hand;
				stdout.printf ("ok\n");
			}
		}
		stdout.flush ();
	}
	return 0;
}
