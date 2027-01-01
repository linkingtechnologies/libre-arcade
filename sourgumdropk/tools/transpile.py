# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""Translate SourGumdropK.pyw to public/src/original.js, function by function.

Usage, from the game folder (Python 3.12 or older, for lib2to3):  py -3.12 tools/transpile.py

The program is first turned into Python 3 with the standard lib2to3 fixers. Its syntax tree is then written out as
JavaScript, one class and one method for each of the original's, with the same names and the same order. Where the two
languages differ (lists compared by value, negative indexes, integer division, truth of an empty list and so on) the
output calls the small helpers of public/src/py.js. What the translation leaves out: debugging `print` and `assert`
statements, the appearance settings window (ConfigureSG) and the `__main__` block, which public/src/program.js redoes.
"""
import ast
import json
import pathlib
import sys
import warnings

warnings.filterwarnings('ignore')
from lib2to3.refactor import RefactoringTool, get_fixers_from_package  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'reference' / 'SourGumdropK-2.10' / 'SourGumdropK.pyw'
TARGET = ROOT / 'public' / 'src' / 'original.js'
SKIP_CLASSES = {'ConfigureSG'}

TK_CLASSES = ['Tk', 'Frame', 'Button', 'Label', 'Canvas', 'Menu', 'Menubutton', 'Checkbutton', 'Listbox', 'Scrollbar', 'Text',
              'Toplevel', 'StringVar']
TK_CONSTANTS = ['RAISED', 'SUNKEN', 'RIDGE', 'FLAT', 'NORMAL', 'DISABLED', 'END', 'W', 'E', 'S', 'N', 'EW', 'RIGHT', 'LEFT', 'TOP',
                'BOTTOM', 'VERTICAL', 'SINGLE', 'Y', 'FALSE', 'TRUE']
MODULES = ['random', 'time', 'copy', 'string', 'operator', 'tkinter', 'os', 'sys', 'shutil']
BUILTINS = {'range': 'py.range', 'len': 'py.len', 'str': 'py.str', 'repr': 'py.repr', 'int': 'py.int', 'float': 'py.float',
            'max': 'py.max', 'min': 'py.min', 'sum': 'py.sum', 'set': 'py.set', 'list': 'py.list', 'map': 'py.map',
            'sorted': 'py.sorted', 'exit': 'py.exit', 'abs': 'py.abs', 'eval': 'py.eval', 'open': 'env.open', 'type': 'py.type',
            '__file__': 'env.file'}
LIST_METHODS = {'append', 'extend', 'remove', 'insert', 'index', 'count', 'pop', 'sort', 'reverse'}
STRING_METHODS = {'find', 'split', 'strip', 'rstrip', 'join', 'rjust', 'isdigit', 'lower', 'replace', 'startswith'}
RESERVED = {'new', 'var', 'let', 'const', 'this', 'default', 'function', 'in', 'with', 'delete', 'export', 'import', 'class', 'case',
            'switch', 'yield', 'await', 'enum', 'interface', 'package', 'static', 'super', 'extends', 'void', 'typeof',
            'instanceof', 'catch', 'finally', 'throw', 'arguments', 'eval', 'py', 'tk', 'env'}


def name_of(identifier):
    return identifier + '_' if identifier in RESERVED else identifier


def is_constant(node):
    return isinstance(node, ast.Constant) or (isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub)
                                              and isinstance(node.operand, ast.Constant))


def is_number(node):
    return is_constant(node) and isinstance(getattr(node, 'value', 0), (int, float))


class Scope:
    """Names local to one Python function."""

    def __init__(self, params, body, outer):
        self.params = params
        self.outer = outer
        self.locals = set()
        stack = list(body)
        while stack:
            node = stack.pop()
            if isinstance(node, (ast.FunctionDef, ast.ClassDef)):
                self.locals.add(node.name)
                continue
            if isinstance(node, ast.Lambda):
                continue
            if isinstance(node, (ast.ListComp, ast.GeneratorExp)):
                stack.extend([node.elt, *[g.iter for g in node.generators], *[i for g in node.generators for i in g.ifs]])
                continue
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
                self.locals.add(node.id)
            stack.extend(ast.iter_child_nodes(node))
        self.locals -= set(params)

    def knows(self, identifier):
        return identifier in self.locals or identifier in self.params or (self.outer is not None and self.outer.knows(identifier))


class Emitter:
    def __init__(self, tree):
        self.classes = {n.name for n in tree.body if isinstance(n, ast.ClassDef)}
        self.functions = {n.name for n in tree.body if isinstance(n, ast.FunctionDef)}
        self.scope = None
        self.class_names = {}  # names bound so far in the class body being written
        self.current_class = None
        self.globals = set()
        self.temp = 0
        # Methods read without being called (`get_type = self.get_type`, `command=self.destroy`) keep their object.
        self.method_names = {f.name for c in tree.body if isinstance(c, ast.ClassDef) for f in c.body
                             if isinstance(f, ast.FunctionDef)} | {'destroy', 'quit', 'yview'}

    # ---------------------------------------------------------------- expressions
    def fresh(self):
        self.temp += 1
        return f't{self.temp}_'

    def name(self, identifier):
        if self.scope is not None and self.scope.knows(identifier):
            return name_of(identifier)
        if identifier in self.class_names:
            return f'{self.current_class}.{identifier}'
        if identifier in self.classes or identifier in self.functions:
            return identifier
        if identifier in TK_CLASSES or identifier in TK_CONSTANTS:
            return identifier
        if identifier in MODULES:
            return identifier
        if identifier in BUILTINS:
            return BUILTINS[identifier]
        self.globals.add(identifier)
        return name_of(identifier)

    def cond(self, node):
        """An expression used as a truth value."""
        if isinstance(node, ast.BoolOp):
            op = ' && ' if isinstance(node.op, ast.And) else ' || '
            return '(' + op.join(self.cond(v) for v in node.values) + ')'
        if isinstance(node, ast.Compare) or (isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not)):
            return self.expr(node)
        if isinstance(node, ast.Constant) and isinstance(node.value, bool):
            return self.expr(node)
        return f'py.t({self.expr(node)})'

    def arguments(self, call):
        parts = [self.expr(a) for a in call.args]
        if call.keywords:
            parts.append('py.kw({' + ', '.join(f'{k.arg}: {self.expr(k.value)}' for k in call.keywords) + '})')
        return ', '.join(parts)

    def call(self, node):
        func = node.func
        args = self.arguments(node)
        if isinstance(func, ast.Name):
            target = self.name(func.id)
            if (func.id in self.classes or func.id in TK_CLASSES) and not (self.scope and self.scope.knows(func.id)):
                return f'new {target}({args})'
            return f'{target}({args})'
        if isinstance(func, ast.Attribute):
            is_module = isinstance(func.value, ast.Name) and func.value.id in MODULES and not self.scope.knows(func.value.id)
            if not is_module and func.attr in LIST_METHODS | STRING_METHODS:
                rest = f', {args}' if args else ''
                return f'py.m_{func.attr}({self.expr(func.value)}{rest})'
        return f'{self.expr(func, called=True)}({args})'

    def compare(self, node):
        parts = []
        left = node.left
        for op, right in zip(node.ops, node.comparators):
            a, b = self.expr(left), self.expr(right)
            # In Python True == 1 and False == 0, so comparisons with those go through py.eq.
            direct = any(is_constant(x) and getattr(x, 'value', None) not in (0, 1) for x in (left, right))
            none = any(isinstance(x, ast.Constant) and x.value is None for x in (left, right))
            if isinstance(op, (ast.Eq, ast.NotEq)):
                negate = isinstance(op, ast.NotEq)
                if none:
                    text = f'{a} {"!=" if negate else "=="} {b}'
                elif direct:
                    text = f'{a} {"!==" if negate else "==="} {b}'
                else:
                    text = f'{"!" if negate else ""}py.eq({a}, {b})'
            elif isinstance(op, (ast.Is, ast.IsNot)):
                sign = ('!=' if isinstance(op, ast.IsNot) else '==') + ('' if none else '=')
                text = f'{a} {sign} {b}'
            elif isinstance(op, (ast.In, ast.NotIn)):
                text = f'{"!" if isinstance(op, ast.NotIn) else ""}py.has({b}, {a})'
            else:
                sign = {ast.Lt: '<', ast.LtE: '<=', ast.Gt: '>', ast.GtE: '>='}[type(op)]
                text = f'{a} {sign} {b}'
            parts.append(f'({text})')
            left = right
        return parts[0] if len(parts) == 1 else '(' + ' && '.join(parts) + ')'

    def binop(self, op, left, right, a, b):
        if isinstance(op, ast.Add):
            return f'({a} + {b})' if is_constant(left) or is_constant(right) else f'py.add({a}, {b})'
        if isinstance(op, ast.Sub):
            return f'({a} - {b})'
        if isinstance(op, ast.Mult):
            return f'({a} * {b})' if is_number(left) and is_number(right) else f'py.mul({a}, {b})'
        # JavaScript has one kind of number: a division Python makes with decimals is known by its operands.
        decimal = lambda x: (isinstance(x, ast.Constant) and isinstance(x.value, float)) or (
            isinstance(x, ast.Call) and isinstance(x.func, ast.Name) and x.func.id == 'float')
        if isinstance(op, ast.Div) and (decimal(left) or decimal(right)):
            return f'({a} / {b})'
        helper = {ast.Div: 'div', ast.FloorDiv: 'div', ast.Mod: 'mod', ast.BitOr: 'bitor', ast.BitAnd: 'bitand', ast.BitXor: 'bitxor'}
        return f'py.{helper[type(op)]}({a}, {b})'

    def function_value(self, args, body_lines):
        """A closure whose parameter defaults are taken when it is made, as Python does."""
        params = [name_of(a.arg) for a in args.args]
        first = len(params) - len(args.defaults)
        if not args.defaults:
            return f'({", ".join(params)}) => {{\n{body_lines}\n}}'
        outer = [f'd{i}_' for i in range(len(args.defaults))]
        inner = params[:first] + [f'{params[first + i]} = {outer[i]}' for i in range(len(outer))]
        values = ', '.join(self.expr(d) for d in args.defaults)
        return f'(({", ".join(outer)}) => ({", ".join(inner)}) => {{\n{body_lines}\n}})({values})'

    def expr(self, node, called=False):
        if isinstance(node, ast.Constant):
            return 'null' if node.value is None else json.dumps(node.value)
        if isinstance(node, ast.Name):
            return self.name(node.id)
        if isinstance(node, ast.Attribute):
            owner = node.value.id if isinstance(node.value, ast.Name) else None
            if (isinstance(node.ctx, ast.Load) and node.attr in self.method_names and not called
                    and owner not in self.classes and owner not in TK_CLASSES and owner not in MODULES):
                return f'py.bound({self.expr(node.value)}, {json.dumps(node.attr)})'
            return f'{self.expr(node.value)}.{node.attr}'
        if isinstance(node, ast.Call):
            return self.call(node)
        if isinstance(node, ast.Subscript):
            value = self.expr(node.value)
            index = node.slice
            if isinstance(index, ast.Slice):
                assert index.step is None
                low = self.expr(index.lower) if index.lower else 'null'
                high = self.expr(index.upper) if index.upper else 'null'
                return f'py.slice({value}, {low}, {high})'
            return f'py.item({value}, {self.expr(index)})'
        if isinstance(node, ast.Compare):
            return self.compare(node)
        if isinstance(node, ast.BoolOp):
            helper = 'py.and' if isinstance(node.op, ast.And) else 'py.or'
            result = self.expr(node.values[-1])
            for value in reversed(node.values[:-1]):
                result = f'{helper}({self.expr(value)}, () => {result})'
            return result
        if isinstance(node, ast.UnaryOp):
            if isinstance(node.op, ast.Not):
                return f'!{self.cond(node.operand)}'
            assert isinstance(node.op, ast.USub)
            return f'(-{self.expr(node.operand)})'
        if isinstance(node, ast.BinOp):
            return self.binop(node.op, node.left, node.right, self.expr(node.left), self.expr(node.right))
        if isinstance(node, ast.Dict):
            assert not node.keys, 'only empty dictionaries'
            return 'new Map()'
        if isinstance(node, ast.List):
            return '[' + ', '.join(self.expr(e) for e in node.elts) + ']'
        if isinstance(node, ast.Tuple):
            return 'py.tup([' + ', '.join(self.expr(e) for e in node.elts) + '])'
        if isinstance(node, ast.ListComp):
            outer_scope = self.scope
            names = [n.id for g in node.generators for n in ast.walk(g.target) if isinstance(n, ast.Name)]
            self.scope = Scope(names, [], outer_scope)
            lines = []
            for generator in node.generators:
                target = generator.target
                pattern = name_of(target.id) if isinstance(target, ast.Name) else '[' + ', '.join(name_of(e.id) for e in target.elts) + ']'
                lines.append(f'for (const {pattern} of py.iter({self.expr(generator.iter)})) {{')
                for test in generator.ifs:
                    lines.append(f'if (!{self.cond(test)}) continue;')
            lines.append(f'out_.push({self.expr(node.elt)});')
            lines.extend('}' for _ in node.generators)
            self.scope = outer_scope
            return '(() => { const out_ = []; ' + ' '.join(lines) + ' return out_; })()'
        if isinstance(node, ast.Lambda):
            outer_scope = self.scope
            self.scope = Scope([a.arg for a in node.args.args], [], outer_scope)
            body = f'return {self.expr(node.body)};'
            self.scope = outer_scope
            return self.function_value(node.args, body)
        raise NotImplementedError(ast.dump(node)[:200])

    # ---------------------------------------------------------------- statements
    def assign(self, target, value):
        """`value` is JavaScript text."""
        if isinstance(target, ast.Name):
            return f'{self.name(target.id)} = {value};'
        if isinstance(target, ast.Attribute):
            return f'{self.expr(target)} = {value};'
        if isinstance(target, ast.Subscript):
            return f'py.setitem({self.expr(target.value)}, {self.expr(target.slice)}, {value});'
        assert isinstance(target, (ast.Tuple, ast.List)), ast.dump(target)
        temp = self.fresh()
        parts = [self.assign(e, f'{temp}[{i}]') for i, e in enumerate(target.elts)]
        return f'{{ const {temp} = {value}; {" ".join(parts)} }}'

    def block(self, statements):
        return '\n'.join(filter(None, (self.statement(s) for s in statements)))

    def statement(self, node):
        if isinstance(node, ast.Expr):
            if isinstance(node.value, ast.Constant):
                return ''
            if isinstance(node.value, ast.Call) and isinstance(node.value.func, ast.Name) and node.value.func.id == 'print':
                return ''
            if (isinstance(node.value, ast.Call) and isinstance(node.value.func, ast.Name) and node.value.func.id == 'exec'):
                return f'py.exec(self, {self.expr(node.value.args[0])});'
            return f'{self.expr(node.value)};'
        if isinstance(node, ast.Assign):
            value = self.expr(node.value)
            if len(node.targets) == 1:
                return self.assign(node.targets[0], value)
            temp = self.fresh()
            return f'{{ const {temp} = {value}; {" ".join(self.assign(t, temp) for t in node.targets)} }}'
        if isinstance(node, ast.AugAssign):
            load = ast.copy_location(type(node.target)(**{f: getattr(node.target, f) for f in node.target._fields}), node.target)
            load.ctx = ast.Load()
            current, value = self.expr(load), self.expr(node.value)
            if isinstance(node.op, ast.Add):
                result = f'({current} + {value})' if is_constant(node.value) else f'py.iadd({current}, {value})'
            else:
                result = self.binop(node.op, load, node.value, current, value)
            return self.assign(node.target, result)
        if isinstance(node, ast.If):
            text = f'if ({self.cond(node.test)}) {{\n{self.block(node.body)}\n}}'
            if node.orelse:
                text += f' else {{\n{self.block(node.orelse)}\n}}'
            return text
        if isinstance(node, ast.For):
            assert not node.orelse
            source = self.expr(node.iter)
            if isinstance(node.target, ast.Name):
                return f'for ({self.name(node.target.id)} of py.iter({source})) {{\n{self.block(node.body)}\n}}'
            temp = self.fresh()
            return f'for (const {temp} of py.iter({source})) {{\n{self.assign(node.target, temp)}\n{self.block(node.body)}\n}}'
        if isinstance(node, ast.While):
            assert not node.orelse
            return f'while ({self.cond(node.test)}) {{\n{self.block(node.body)}\n}}'
        if isinstance(node, ast.Return):
            return f'return {self.expr(node.value)};' if node.value is not None else 'return null;'
        if isinstance(node, ast.Break):
            return 'break;'
        if isinstance(node, ast.Continue):
            return 'continue;'
        if isinstance(node, ast.Assert):
            message = self.expr(node.msg) if node.msg is not None else "''"
            return f'if (!({self.cond(node.test)})) py.assertion({message});'
        if isinstance(node, (ast.Pass, ast.Import, ast.ImportFrom)):
            return ''
        if isinstance(node, ast.Try):
            assert not node.orelse and not node.finalbody and len(node.handlers) == 1
            handler = node.handlers[0]
            return (f'try {{\n{self.block(node.body)}\n}} catch (error_) {{\nif (!py.isError(error_, {json.dumps(handler.type.id)})) '
                    f'throw error_;\n{self.block(handler.body)}\n}}')
        if isinstance(node, ast.FunctionDef):
            return f'{name_of(node.name)} = {self.closure(node)};'
        raise NotImplementedError(ast.dump(node)[:200])

    def body_of(self, node, params):
        outer = self.scope
        self.scope = Scope(params, node.body, outer)
        text = self.block(node.body)
        declared = sorted(name_of(n) for n in self.scope.locals)
        self.scope = outer
        return (f'let {", ".join(declared)};\n' if declared else '') + text

    def closure(self, node):
        return self.function_value(node.args, self.body_of(node, [a.arg for a in node.args.args]))

    def signature(self, args):
        first = len(args.args) - len(args.defaults)
        parts = []
        for i, a in enumerate(args.args):
            parts.append(name_of(a.arg) if i < first else f'{name_of(a.arg)} = {self.expr(args.defaults[i - first])}')
        return ', '.join(parts)

    def function(self, node):
        params = [a.arg for a in node.args.args]
        return f'function {node.name}({self.signature(node.args)}) {{\n{self.body_of(node, params)}\n}}'

    def klass(self, node):
        name = node.name
        base = node.bases[0].id if node.bases else None
        self.current_class, self.class_names = name, {}
        methods, attributes = {}, []
        for item in node.body:
            if isinstance(item, ast.FunctionDef):
                methods[item.name] = item  # as in Python, the last definition wins
            elif isinstance(item, ast.Assign):
                value = self.expr(item.value) if name != 'SGP' else json.dumps(ast.literal_eval(item.value), separators=(',', ':'))
                for target in item.targets:
                    self.class_names[target.id] = True
                    attributes.append(f'py.classAttribute({name}, {json.dumps(target.id)}, {value});')
            else:
                assert isinstance(item, ast.Pass) or (isinstance(item, ast.Expr) and isinstance(item.value, ast.Constant)), \
                    ast.dump(item)[:200]
        self.class_names = {}
        lines = [f'class {name}{f" extends {base}" if base else ""} {{']
        init = '__init__' in methods
        if base:
            lines.append(f'constructor(...a) {{ super(tk.LATER); {name}.__init__(this, ...a); }}')
        elif init:
            lines.append(f'constructor(...a) {{ {name}.__init__(this, ...a); }}')
        for method in methods.values():
            params = [a.arg for a in method.args.args]
            lines.append(f'static {method.name}({self.signature(method.args)}) {{\n{self.body_of(method, params)}\n}}')
        lines.append('}')
        for method_name in methods:
            if method_name != '__init__':
                lines.append(f'py.method({name}, {json.dumps(method_name)});')
        return '\n'.join(lines + attributes)


def python3_source():
    text = SOURCE.read_text(encoding='ascii')
    if not text.endswith('\n'):
        text += '\n'
    tool = RefactoringTool(get_fixers_from_package('lib2to3.fixes'))
    return str(tool.refactor_string(text, SOURCE.name))


def translate():
    tree = ast.parse(python3_source())
    emitter = Emitter(tree)
    parts, exported = [], []
    for node in tree.body:
        if isinstance(node, ast.ClassDef):
            if node.name in SKIP_CLASSES:
                continue
            parts.append(emitter.klass(node))
            exported.append(node.name)
        elif isinstance(node, ast.FunctionDef):
            parts.append(emitter.function(node))
            exported.append(node.name)
    # Names the functions take from the module: the variables of the original's start-up block.
    shared = sorted(n for n in emitter.globals if n not in ('self',))
    header = (
        '// Generated by tools/transpile.py from reference/SourGumdropK-2.10/SourGumdropK.pyw. Do not edit by hand.\n'
        '// SPDX-FileCopyrightText: 2008-2011 Rod Gerstad\n'
        '// SPDX-License-Identifier: GPL-2.0-or-later\n'
        '// SourGumdropK 2.10, translated. See specs/port-map.md.\n'
        '/* eslint-disable */\n\n'
        'export function createProgram(env) {\n'
        'const { py, tk } = env;\n'
        f'const {{ {", ".join(TK_CLASSES)} }} = tk;\n'
        f'const {{ {", ".join(TK_CONSTANTS)} }} = tk.constants;\n'
        f'const {{ {", ".join(MODULES)} }} = env.modules;\n'
        + (f'let {", ".join(name_of(n) for n in shared)};\n' if shared else ''))
    accessors = ''.join(f'get {name_of(n)}() {{ return {name_of(n)}; }}, set {name_of(n)}(v) {{ {name_of(n)} = v; }}, ' for n in shared)
    footer = f'\nreturn {{ {", ".join(exported)}, shared: {{ {accessors}}} }};\n}}\n'
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(header + '\n'.join(parts) + footer, encoding='utf-8', newline='\n')
    print(f'{TARGET.relative_to(ROOT)}: {len(exported)} classes and functions; module variables: {", ".join(shared)}')


if __name__ == '__main__':
    sys.exit(translate())
