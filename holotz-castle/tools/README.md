# Tools

The oracle needs Linux or WSL with g++, make, patch, python3 and a static SDL
1.2 (`SDL_PREFIX`, default `$HOME/.cache/caph-oracle/deps`; `ri-li/tools/oracle/build-sdl.sh`
shows how to build one).

```sh
bash tools/oracle/build.sh                 # in WSL: builds harness and appharness in ~/.cache/holotz-oracle
node tools/fuzz.mjs <work-dir> 6           # from Windows: random runs, compared
node tools/fuzz.mjs <work-dir> 4 2 all 400 # keys picked to reach the ropes
node tools/record.mjs <work-dir>           # keep some as test fixtures
node tools/app-compare.mjs run <work-dir>  # the whole game, scenario by scenario
node tools/app-record.mjs <work-dir>      # keep that output as test fixtures
node tools/inventory.mjs                   # parse every original file
node tools/manifest.mjs                    # after changing public/data
```

The sound decoder's test data is what SDL reads from each file, taken in WSL with
`~/.cache/holotz-oracle/appharness --wav public/data/sound/*.wav > test/fixtures/wav.txt`.
