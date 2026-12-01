const fs = require("fs");
const vm = require("vm");

const store = {
  jlpt_custom_words: JSON.stringify([
    { id: "u1", jp: "猫", rd: "ねこ", th: "แมว", ch: "สัตว์" },
  ]),
  jlpt_review_list: JSON.stringify(["u1"]),
};
let downloaded = null;
let clipboardText = null;

const elements = {};
function makeEl(id) {
  if (!elements[id]) {
    elements[id] = {
      id,
      innerHTML: "",
      textContent: "",
      value: "",
      className: "",
      style: {},
      classList: {
        _set: new Set(),
        add(c) {
          this._set.add(c);
        },
        remove(c) {
          this._set.delete(c);
        },
        contains(c) {
          return this._set.has(c);
        },
      },
      click() {
        if (this.download && this.href) {
          downloaded = { download: this.download, href: this.href };
        }
      },
      remove() {},
      focus() {},
      select() {},
    };
  }
  return elements[id];
}

const ctx = {
  console,
  Date,
  Math,
  JSON,
  Set,
  Array,
  Object,
  String,
  Number,
  Boolean,
  Error,
  setTimeout,
  clearTimeout,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
  },
  navigator: {
    clipboard: {
      writeText: async (t) => {
        clipboardText = t;
      },
    },
  },
  Blob: class Blob {
    constructor(parts, opts) {
      this.parts = parts;
      this.opts = opts;
    }
  },
  File: class File {
    constructor(parts, name, opts) {
      this.parts = parts;
      this.name = name;
      this.opts = opts;
    }
  },
  URL: {
    createObjectURL: (b) => "blob:mock-" + b.parts[0].length,
    revokeObjectURL: () => {},
  },
  document: {
    getElementById: (id) => makeEl(id),
    createElement: (tag) => makeEl("created_" + tag + "_" + Math.random()),
    body: { appendChild: () => {} },
  },
  window: {},
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync("js/utils.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync("js/backup.js", "utf8"), ctx);

(async () => {
  ctx.openBackup();
  if (!elements["backup-modal"].classList.contains("open")) {
    throw new Error("backup-modal did not open");
  }
  await ctx.exportBackup();
  if (!downloaded || !downloaded.download.startsWith("jlpt-backup-")) {
    throw new Error(
      "exportBackup did not trigger download: " + JSON.stringify(downloaded),
    );
  }
  await ctx.copyBackup();
  if (!clipboardText) throw new Error("copyBackup failed");
  const parsed = ctx.parseBackup(clipboardText);
  if (!parsed.jlpt_custom_words || parsed.jlpt_custom_words.length !== 1) {
    throw new Error("parseBackup missing custom words");
  }
  if (!parsed.jlpt_review_list || parsed.jlpt_review_list[0] !== "u1") {
    throw new Error("parseBackup missing review list");
  }
  console.log("BACKUP & EXPORT VERIFICATION PASSED:", downloaded.download);
})();
