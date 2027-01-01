// Stand-in for NullpoMino's engine: only what BasicAI's search reads, set as the
// rules of Netris have it (no hold, no wall kicks, one way to turn, no combos).
package mu.nu.nullpo.game.play;

import java.util.Random;
import mu.nu.nullpo.game.component.Field;
import mu.nu.nullpo.game.component.Piece;
import mu.nu.nullpo.game.component.WallkickResult;

public class GameEngine {
	public enum LineGravity { NATIVE, CASCADE, CASCADE_SLOW }
	public static final int COMBO_TYPE_DISABLE = 0;

	public static class Rules {
		public boolean rotateWallkick = false, rotateButtonAllowReverse = false, rotateButtonAllowDouble = false;
		public int rotateMaxUpwardWallkick = -1;
	}

	public static class Wallkick {
		public WallkickResult executeWallkick(int x, int y, int dir, int rtOld, int rtNew, boolean up, Piece p, Field f, Object c) {
			return null;
		}
	}

	public static class Statistics { public int time; }

	public boolean timerActive;
	public Statistics statistics = new Statistics();
	public Random random = new Random(0);
	public Field field;
	public Piece nowPieceObject, holdPieceObject;
	public int nowPieceX, nowPieceY, combo, comboType = COMBO_TYPE_DISABLE, nextPieceCount, nowUpwardWallkickCount;
	public Rules ruleopt = new Rules();
	public Wallkick wallkick = null;

	public boolean isHoldOK() { return false; }
	public boolean isRotateButtonDefaultRight() { return false; }
	public Piece getNextObject(int n) { return null; }
	public int getSpawnPosX(Field f, Piece p) { return 0; }
	public int getSpawnPosY(Piece p) { return 0; }
}
