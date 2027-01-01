// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The translated program, started as its `__main__` block starts it, with the few methods that cannot be the same in a
// browser replaced: windows that block until closed, files, the screen size. Each replacement says what it changes.

import * as py from './py.js';
import { createProgram } from './original.js';
import { createTk } from './tk.js';

const unused = () => {
  throw new py.PyError('NotImplemented', 'not used in the browser');
};

/**
 * host: width(widget), height(widget), message(kind, title, text), flash(colours), pickFile() -> Promise<string|null>,
 * saveFile(name, text), random: {shuffle, randint, randrange}, time() in seconds.
 */
export function startProgram(host, puzzleIndex = null) {
  const tk = createTk(host);
  const env = {
    py,
    tk,
    file: '',
    open: unused,
    modules: {
      random: host.random,
      time: { time: host.time, sleep: () => {} },
      copy: { copy: py.copy, deepcopy: (value) => py.deepcopy(value) },
      string: { split: (text) => py.m_split(text) },
      operator: { itemgetter: (i) => (x) => x[i] },
      tkinter: tk,
      os: {},
      sys: { argv: ['SourGumdropK.pyw'] },
      shutil: {},
    },
  };
  const P = createProgram(env);
  const { SGG, SGP, SGWG, SGHint, SGHandleStatus, SGSudoku, SGWidget, SelectPuzzle, EnterPuzzle, ShowDifficulty, SGIO, Options } = P;

  /** Run `then` when a window is closed; at once if it already is. */
  const whenClosed = (window, then) => (window._destroyed ? then() : window._whenDestroyed(then));

  // --- no home folder, preferences file or screen to measure
  SGWidget.get_app_dir = () => {
    SGG.APP_NAME = 'SourGumdropK';
    SGG.APP_PATH = '';
    SGG.APP_DATA_PATH = '';
    SGG.APP_SAVES = '';
  };
  SGWidget.load_preferences = () => {};
  SGWidget.dmblbit = () => {
    SGG.MAX_CELLS_ACROSS = 30;
    SGG.MAX_CELLS_DOWN = 30;
    return true;
  };
  SGWidget.where_am_i = () => py.tup([0, 0]);

  // --- the solved puzzle's rainbow on the toolbar, drawn by the page instead of sleeping between colours
  // As there, every toolbar button ends up in its plain colour.
  SGWidget.flash = (self) => {
    for (const button of SGWG.my_toolbar_buttons) button.configure({ bg: self.wdc.toolbar_button_colour });
    host.flash(['red', 'orange', 'yellow', 'green', 'Blue', 'violet']);
  };

  // --- the menu without "Configure" (appearance), "Uninstall" and "Quit"
  const originalOptions = Options.__init__;
  const REMOVED = ['Configure ', 'Uninstall ', 'Quit'];
  Options.__init__ = (self) => {
    originalOptions(self);
    self.options = self.options.filter((option) => !REMOVED.some((start) => option.txt.startsWith(start)));
    self.count = self.options.length;
  };

  // --- built-in puzzle list: act when the window closes
  const load = (self, then) => {
    const dialog = new SelectPuzzle(0, 0);
    whenClosed(dialog, () => {
      if (SelectPuzzle.selected !== -1) self.fetch_init_selected_puzzle(SelectPuzzle.selected);
      then();
    });
    return dialog;
  };
  const selectPuzzle = (self, done) =>
    load(self, () => {
      self.init_for_new_puzzle();
      done();
    });

  /** The end of the original's ido_get_puzzle_from_widget and ido_get_puzzle_from_file. */
  const afterLoad = (self, loaded, done) => {
    if (!loaded) self.fetch_init_selected_puzzle(0); // load puzzle 0
    else {
      self.init_for_new_puzzle();
      SGWG.puzzle_index = 0;
    }
    self.master.config({ cursor: 'arrow' });
    done();
  };

  const tooLarge = (pv) => {
    if (P.will_i_fit(pv.lenx, pv.leny) !== 0) return false;
    tk.messagebox.showwarning(`${SGG.APP_NAME}    `, 'Error: puzzle to large for screen       ');
    return true;
  };

  const show = (self) => {
    SGG.button_status = new SGHandleStatus();
    P.init_SGWG(SGG.sg);
    self.make_grid_down(SGG.sg);
    self.refresh_widgets();
  };

  /** The loading half shared by typed puzzles and puzzle files without XML. */
  const loadTyped = (self, pv) => {
    if (tooLarge(pv)) return false;
    const sg = SGG.sg;
    SGG.OPS = [];
    sg.set_solutions();
    sg.do_sums();
    sg.do_sum_indexes();
    self.candidate_colours_none();
    SGHint.delete(SGG.hint);
    show(self);
    return true;
  };

  // --- puzzle entry
  const enterPuzzle = (self, done) => {
    self.master.config({ cursor: 'watch' });
    const dialog = new EnterPuzzle(null, 0, 0);
    whenClosed(dialog, () => {
      const pv = dialog.pv;
      let loaded = false;
      if (pv.status && !tooLarge(pv)) {
        const sg = SGG.sg;
        sg.set_solutions();
        sg.do_sums();
        sg.do_sum_indexes();
        self.candidate_colours_none();
        SGHint.delete(SGG.hint);
        show(self);
        loaded = true;
      }
      afterLoad(self, loaded, done);
    });
  };

  // --- reading a puzzle file: do_get_puzzle_from_file, with the file already read
  const readPuzzle = async (self, done) => {
    self.master.config({ cursor: 'watch' });
    let text = await host.pickFile();
    if (text === null) {
      afterLoad(self, false, done);
      return;
    }
    text = text.replace(/\r\n?/g, '\n');
    let pv = new SGIO();
    if (pv.format(text) === 0) {
      pv.parse_data(text.split(/(?<=\n)/));
      pv.input_lines = text;
      const edit = () => {
        const dialog = new EnterPuzzle(pv, 0, 0);
        whenClosed(dialog, () => {
          pv = dialog.pv;
          afterLoad(self, pv.status ? loadTyped(self, pv) : false, done);
        });
      };
      if (!pv.status || pv.sg.solve_sg_sudoku(true) !== SGG.SOLVED) edit();
      else afterLoad(self, loadTyped(self, pv), done);
      return;
    }
    pv.parse_xml(text);
    pv.parse_xml_2();
    let loaded = false;
    if (!pv.status) tk.messagebox.showwarning(`${SGG.APP_NAME}    `, 'Error in input: cannot parse data      ');
    else if (!tooLarge(pv)) {
      SGHint.delete(SGG.hint);
      self.candidate_colours_none();
      SGG.sg = pv.sg;
      show(self);
      loaded = true;
    }
    afterLoad(self, loaded, done);
  };

  // --- saving: the same XML, offered as a download
  SGWidget.do_write_puzzle_to_file = () => {
    const pieces = [];
    new SGIO().write_puzzle({ write: (s) => pieces.push(s), close: () => {} });
    host.saveFile(`sourgumdropk-${SGWG.puzzle_index}.xml`, pieces.join(''));
  };

  const LATER = {
    'self.ido_select_puzzle()': selectPuzzle,
    'self.ido_get_puzzle_from_widget()': enterPuzzle,
    'self.ido_get_puzzle_from_file()': readPuzzle,
  };
  const waiting = { promise: Promise.resolve() };
  SGWidget.exec_option = (self, command) => {
    const done = () => {
      self.do_toolbar();
      self.fileMenu();
    };
    if (LATER[command]) waiting.promise = Promise.resolve(LATER[command](self, done));
    else {
      py.exec(self, command);
      done();
    }
  };

  // --- the `__main__` block
  P.make_indexes();
  P.set_puzzle_set();
  const count = py.len(SGP.PUZZLES);
  const index = puzzleIndex ?? host.random.randrange(count);
  const solution = P.fetch_selected_puzzle(index);
  const sg = new SGSudoku();
  SGG.sg = sg;
  P.shared.sg = sg; // the module variable the original's "Check puzzle" reads
  sg.load_sg_sudoku(solution);
  sg.make_dic();
  SGG.hint = new SGHint();
  SGG.hint.hint_on(); // start with hints showing candidates
  P.init_SGWG(sg);
  SGWG.puzzle_index = index;
  SGG.button_status = new SGHandleStatus();
  const app = new SGWidget();

  return { P, tk, app, waiting, dialogs: { SelectPuzzle, EnterPuzzle, ShowDifficulty } };
}
