// SPDX-License-Identifier: GPL-3.0-or-later
// Reads "piece board" lines (board: 200 characters, top row first) and prints
// what BasicAI's search answers. nullpomino.mjs puts the search, cut out of
// BasicAI.java unchanged, where the marker is.
import mu.nu.nullpo.game.component.*;
import mu.nu.nullpo.game.play.GameEngine;
import java.io.BufferedReader;
import java.io.FileReader;

public class Oracle {
	boolean bestHold, forceHold;
	int bestX, bestY, bestRt, bestXSub, bestYSub, bestRtSub, bestPts, thinkLastPieceNo;

	/*SEARCH*/

	public static void main(String[] args) throws Exception {
		BufferedReader in = new BufferedReader(new FileReader(args[0]));
		for (String line; (line = in.readLine()) != null;) {
			String[] parts = line.split(" ");
			GameEngine engine = new GameEngine();
			engine.field = new Field();
			for (int y = 0; y < 20; y++)
				for (int x = 0; x < 10; x++)
					if (parts[1].charAt(y * 10 + x) == '#') engine.field.setBlockColor(x, y, Block.BLOCK_COLOR_GRAY);
			engine.nowPieceObject = new Piece(Integer.parseInt(parts[0]));
			// A new Piece's blocks have no colour; an empty colour would leave no mark.
			engine.nowPieceObject.setColor(Block.BLOCK_COLOR_GRAY);
			engine.nowPieceX = 3;
			engine.nowPieceY = -2;
			Oracle ai = new Oracle();
			ai.thinkBestPosition(engine, 0);
			System.out.println(ai.bestX + " " + ai.bestY + " " + ai.bestRt + " " + ai.bestXSub + " " + ai.bestYSub + " " + ai.bestRtSub + " " + ai.bestPts);
		}
	}
}
