# SPDX-License-Identifier: GPL-3.0-or-later
#
# Summary times of the people in the Meta-T data of Lindstedt and Gray, for the
# comparison in ../specs/pacing.md. Standard library only:
#
#     python scripts/meta-t.py path/to/data/eps_15.tsv
#
# The data are at https://osf.io/78ebg/. The project states no licence, so they
# are not copied into this repository.

import collections
import csv
import statistics
import sys


def rows(path):
    # R wrote row names with no header cell: the data rows have one field more.
    with open(path, encoding="utf-8", errors="replace", newline="") as handle:
        reader = csv.reader(handle, delimiter="\t")
        head = next(reader)
        for row in reader:
            yield dict(zip(head, row[1:] if len(row) == len(head) + 1 else row))


def gravity(episodes):
    """Milliseconds a row at each level, from pieces nobody pushed down."""
    times = collections.defaultdict(lambda: collections.defaultdict(list))
    previous = None
    for e in episodes:
        if (previous and (previous["SID"], previous["game_number"]) == (e["SID"], e["game_number"])
                and float(e["u_drops"]) == 0 and e["lines_cleared"] == previous["lines_cleared"]
                and float(e["s_drops"])):
            times[int(float(e["level"]))][float(e["s_drops"])].append(float(e["ts"]) - float(previous["ts"]))
        previous = e
    for level in range(10):
        points = [(n, statistics.median(v)) for n, v in times[level].items() if len(v) >= 20]
        mx = statistics.mean(x for x, _ in points)
        my = statistics.mean(y for _, y in points)
        slope = sum((x - mx) * (y - my) for x, y in points) / sum((x - mx) ** 2 for x, _ in points)
        yield level, 1000 * slope


def pieces(episodes):
    """The authors' filter: one subject out, and the last level of every game."""
    episodes = [e for e in episodes if e["SID"] != "F2015_1"]
    highest = {}
    for e in episodes:
        game = (e["SID"], e["game_number"])
        highest[game] = max(highest.get(game, 0), int(float(e["level"])))
    previous = None
    for e in episodes:
        game, level = (e["SID"], e["game_number"]), int(float(e["level"]))
        length = None
        if previous and (previous["SID"], previous["game_number"]) == game:
            length = float(e["ts"]) - float(previous["ts"])
        previous = e
        if level == highest[game]:
            continue
        first, drop = float(e["initial_lat"]) / 1000, float(e["drop_lat"]) / 1000
        moves = int(float(e["rots"])) + int(float(e["trans"]))
        yield {
            "player": e["SID"], "game": game, "level": level, "score": float(e["criterion"]),
            "piece": length if length and 0 < length < 60 else None,
            "drop": drop if drop > 0 else None,
            "first": first if first > 0 else None,
            # Not a column of the data: the time to the drop shared among the moves.
            "gap": (drop - first) / moves if drop > first > 0 and moves else None,
        }


def ranks(values):
    order = sorted(range(len(values)), key=values.__getitem__)
    result = [0] * len(values)
    for rank, index in enumerate(order):
        result[index] = rank
    return result


def main():
    episodes = list(rows(sys.argv[1]))
    print("ms a row:", ", ".join(f"{level}: {ms:.0f}" for level, ms in gravity(episodes)))
    data = list(pieces(episodes))
    score = {p["player"]: p["score"] for p in data}
    players = sorted(score, key=score.get)
    print(len(data), "pieces,", len({p["game"] for p in data}), "games,", len(players), "players")
    groups = {
        "all": players,
        "weakest quarter": players[:len(players) // 4],
        "second quarter": players[len(players) // 4:len(players) // 2],
        "third quarter": players[len(players) // 2:3 * len(players) // 4],
        "strongest quarter": players[3 * len(players) // 4:],
        "ten strongest": players[-10:],
    }
    keys = ("piece", "drop", "first", "gap")
    for level in (None, 6):
        by_player = collections.defaultdict(list)
        for p in data:
            if level is None or p["level"] == level:
                by_player[p["player"]].append(p)
        # A player's median counts from 20 pieces on.
        medians = {key: {} for key in keys}
        for player, own in by_player.items():
            for key in keys:
                values = [p[key] for p in own if p[key] is not None]
                if len(values) >= 20:
                    medians[key][player] = statistics.median(values)
        print(f"\nlevel {'all' if level is None else level}: seconds, median of the players' medians (players)")
        for name, group in groups.items():
            cells = []
            for key in keys:
                values = [medians[key][p] for p in group if p in medians[key]]
                cells.append(f"{key} {statistics.median(values):.2f} ({len(values)})" if values else f"{key} -")
            dropped = [p["drop"] is not None for player in group for p in by_player[player]]
            never = f"never dropped {1 - sum(dropped) / len(dropped):.0%}" if dropped else ""
            print(f"  {name:18}", " | ".join(cells), never)
        both = [p for p in players if p in medians["drop"]]
        a = ranks([score[p] for p in both])
        b = ranks([medians["drop"][p] for p in both])
        print(f"  rank correlation of score and time to the drop: {statistics.correlation(a, b):.2f} ({len(both)})")


main()
