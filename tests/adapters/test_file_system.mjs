// Tests for `adapters/file_system.mjs` Run in the `ace-weaver` folder:
// `node --test tests/adapters/test_file_system.mjs`

import { AceWeaverError } from "../../errors.mjs";
import {
  appendText,
  applyStep,
  assertDirectory,
  copyFile,
  copyFilter,
  copyFolder,
  createText,
  exists,
  fileBytes,
  filesUnder,
  fileStamp,
  folderBytes,
  freeBytes,
  isFolderOnDisk,
  listFileNames,
  listNames,
  makeFolder,
  makePlainFiles,
  makePrivateFolder,
  makeTempFolder,
  move,
  projectTestFiles,
  readBytes,
  readCompositionTemplates,
  readText,
  remove,
  renameAll,
  renameCase,
  renderingProcess,
  renderTempDir,
  sameContent,
  searchText,
  symlinksUnder,
  takeRenderLock,
  writeBytes,
  writeText,
} from "../../adapters/file_system.mjs";
import {
  CLIPS,
  CONTENT,
  DERIVED,
  FAKE_TEMPLATE,
  NOW,
  PATHS,
  RENDER,
  SCRATCH,
  SECOND,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import {
  fakeSkills,
  fakeTemplate,
  LIMIT,
  renderProject,
  tempDir,
} from "../test-helpers/tools.mjs";
import { FOLDER } from "../../strings.mjs";
import { PROJECT_FILE, RENDER_LOCK_FILE } from "../../project_paths.mjs";
import { TEMPLATE_DIR } from "../../adapters/ace_weaver_paths.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("copyFilter", () => {
  test(
    "skips node_modules/ and every symlink, and takes everything else",
    LIMIT,
    () => {
      const dir = fakeTemplate();
      assert.equal(copyFilter(dir, path.join(dir, "node_modules")), false);
      assert.equal(
        copyFilter(dir, path.join(dir, "src", FAKE_TEMPLATE.symlink)),
        false,
      );
      assert.equal(copyFilter(dir, path.join(dir, "src", "Root.tsx")), true);
      assert.equal(copyFilter(dir, path.join(dir, "package.json")), true);
    },
  );
});

describe("renderTempDir", () => {
  test(
    "is a short folder under the home folder, another one for each project",
    LIMIT,
    () => {
      const [first, second] = [PATHS.root, PATHS.target].map((project) =>
        renderTempDir(project, STANDARD.index, RENDER.envHome),
      );
      assert.equal(
        path.dirname(first),
        path.join(RENDER.envHome, ".cache", "ace-weaver-render"),
      );
      assert.match(
        path.basename(first),
        new RegExp(`^${STANDARD.index}-[0-9a-f]{8}$`),
      );
      assert.notEqual(first, second);
    },
  );
  test(
    "leaves room for Chrome's socket path under 108 characters",
    LIMIT,
    () => {
      const socket = path.join(
        renderTempDir(PATHS.root, STANDARD.index, RENDER.envHome),
        "com.google.Chrome.abcdef",
        "SingletonSocket",
      );
      assert.ok(socket.length < 108, socket);
    },
  );
  test(
    "moves to /var/tmp when a long home folder would make the socket path too long",
    LIMIT,
    () => {
      const longHome = path.join(RENDER.envHome, "x".repeat(60));
      const dir = renderTempDir(PATHS.root, STANDARD.index, longHome, 1000);
      assert.equal(path.dirname(dir), "/var/tmp/ace-weaver-1000");
      const socket = path.join(
        dir,
        "com.google.Chrome.abcdef",
        "SingletonSocket",
      );
      assert.ok(socket.length < 108, socket);
    },
  );
});

describe("makePrivateFolder", () => {
  test(
    "makes the folder and its parent readable by the owner only",
    LIMIT,
    () => {
      const parent = path.join(tempDir(), "ace-weaver-test");
      const folder = path.join(parent, SCRATCH.folder);
      makePrivateFolder(folder);
      for (const dir of [parent, folder]) {
        assert.equal(fs.statSync(dir).mode & 0o777, 0o700, dir);
      }
    },
  );
  test("refuses a parent that belongs to another user", LIMIT, () => {
    const folder = path.join(tempDir(), "ace-weaver-test", SCRATCH.folder);
    assert.throws(
      () => makePrivateFolder(folder, process.getuid() + 1),
      (error) =>
        error instanceof AceWeaverError &&
        /belongs to another user or is a link/.test(error.message),
    );
  });
  test("refuses a folder that is a link", LIMIT, () => {
    const dir = tempDir();
    const elsewhere = path.join(dir, "elsewhere");
    fs.mkdirSync(elsewhere);
    const folder = path.join(dir, SCRATCH.folder);
    fs.symlinkSync(elsewhere, folder);
    assert.throws(() => makePrivateFolder(folder), AceWeaverError);
  });
});

describe("freeBytes", () => {
  test(
    "returns the room on the disk, and asks the parent of a folder not made yet",
    LIMIT,
    () => {
      const dir = tempDir();
      const { bavail, bsize, blocks } = fs.statfsSync(dir);
      for (const folder of [dir, path.join(dir, "a", "b")]) {
        const free = freeBytes(folder);
        assert.ok(free >= 0 && free <= blocks * bsize, `${free}`);
        assert.equal(free > 0, bavail > 0);
      }
    },
  );
});

describe("takeRenderLock", () => {
  test(
    "writes this process's id and removes the lock on release",
    LIMIT,
    () => {
      const project = renderProject();
      const release = takeRenderLock(project, { pid: STANDARD.index });
      assert.equal(
        fs.readFileSync(path.join(project, RENDER_LOCK_FILE), "utf8"),
        `${STANDARD.index}\n`,
      );
      release();
      assert.ok(!fs.existsSync(path.join(project, RENDER_LOCK_FILE)));
    },
  );
  test("refuses while a live process holds the lock", LIMIT, () => {
    const project = renderProject();
    takeRenderLock(project, { pid: STANDARD.index });
    assert.throws(
      () => takeRenderLock(project, { pid: SECOND.index, alive: () => true }),
      says(ERROR.renderLocked(STANDARD.index)),
    );
  });
  test("takes over a lock left by a process that died", LIMIT, () => {
    const project = renderProject();
    takeRenderLock(project, { pid: STANDARD.index });
    takeRenderLock(project, { pid: SECOND.index, alive: () => false });
    assert.equal(
      fs.readFileSync(path.join(project, RENDER_LOCK_FILE), "utf8"),
      `${SECOND.index}\n`,
    );
  });
});

describe("writeText", () => {
  test("replaces the text and leaves no second file", LIMIT, () => {
    const dir = tempDir();
    const file = path.join(dir, PROJECT_FILE);
    writeText(file, CONTENT.standard);
    writeText(file, "");
    assert.equal(fs.readFileSync(file, "utf8"), "");
    assert.deepEqual(fs.readdirSync(dir), [PROJECT_FILE]);
  });
  test("a write that fails leaves the old file whole", LIMIT, () => {
    const file = path.join(tempDir(), PROJECT_FILE);
    writeText(file, CONTENT.standard);

    // A folder in the second file's place makes the write fail.
    fs.mkdirSync(`${file}.part`);
    assert.throws(() => writeText(file, ""));
    assert.equal(fs.readFileSync(file, "utf8"), CONTENT.standard);
  });
});

describe("writeBytes", () => {
  test("replaces the bytes and leaves no second file", LIMIT, () => {
    const dir = tempDir();
    const file = path.join(dir, PROJECT_FILE);
    writeBytes(file, Buffer.from(CONTENT.standard));
    assert.equal(fs.readFileSync(file, "utf8"), CONTENT.standard);
    assert.deepEqual(fs.readdirSync(dir), [PROJECT_FILE]);
  });
});

describe("readBytes", () => {
  test("returns the file's bytes as they are", LIMIT, () => {
    const file = path.join(tempDir(), PROJECT_FILE);
    fs.writeFileSync(file, CONTENT.standard);
    assert.deepEqual(readBytes(file), Buffer.from(CONTENT.standard));
  });
});

describe("renderingProcess", () => {
  test("names a live process, and forgets one that died", LIMIT, () => {
    const project = renderProject();
    assert.equal(renderingProcess(project), null);
    takeRenderLock(project, { pid: STANDARD.index });
    assert.equal(
      renderingProcess(project, () => true),
      STANDARD.index,
    );
    assert.equal(
      renderingProcess(project, () => false),
      null,
    );
  });
});

describe("listFileNames", () => {
  test("leaves out hidden files, such as macOS's `._`", LIMIT, () => {
    const folder = tempDir();
    for (const name of [CLIPS.standard, `._${CLIPS.standard}`]) {
      fs.writeFileSync(path.join(folder, name), "");
    }
    assert.deepEqual(listFileNames(folder), [CLIPS.standard]);
  });
});

describe("fileStamp", () => {
  test(
    "changes with the size and the time, and is null without a file",
    LIMIT,
    () => {
      const file = path.join(tempDir(), CLIPS.standard);
      assert.equal(fileStamp(file), null);
      fs.writeFileSync(file, CONTENT.standard);
      fs.utimesSync(file, NOW, NOW);
      const first = fileStamp(file);
      assert.equal(fileStamp(file), first);
      fs.utimesSync(file, NOW, new Date(NOW.getTime() + 60_000));
      assert.notEqual(fileStamp(file), first);
      fs.writeFileSync(file, `${CONTENT.standard}${CONTENT.second}`);
      fs.utimesSync(file, NOW, NOW);
      assert.notEqual(fileStamp(file), first);
    },
  );
});

describe("appendText", () => {
  test("adds to the end, and creates a missing file", LIMIT, () => {
    const file = path.join(tempDir(), SCRATCH.log);
    appendText(file, "a");
    appendText(file, "b");
    assert.equal(fs.readFileSync(file, "utf8"), "ab");
  });
});

describe("createText", () => {
  test("writes a new file, and refuses an existing one", LIMIT, () => {
    const file = path.join(tempDir(), SCRATCH.text);
    createText(file, CONTENT.standard);
    assert.throws(() => createText(file, CONTENT.second));
    assert.equal(fs.readFileSync(file, "utf8"), CONTENT.standard);
  });
});

describe("exists", () => {
  test("is true for a file and a folder", LIMIT, () => {
    const dir = tempDir();
    assert.equal(exists(dir), true);
    assert.equal(exists(path.join(dir, PATHS.absent)), false);
  });
});

describe("fileBytes", () => {
  test("is the size of the file", LIMIT, () => {
    const file = path.join(tempDir(), "f");
    fs.writeFileSync(file, CONTENT.standard);
    assert.equal(fileBytes(file), Buffer.byteLength(CONTENT.standard));
  });
});

describe("isFolderOnDisk", () => {
  test("is true only for a folder", LIMIT, () => {
    const dir = tempDir();
    const file = path.join(dir, "f");
    fs.writeFileSync(file, "");
    assert.deepEqual(
      [dir, file, path.join(dir, PATHS.absent)].map(isFolderOnDisk),
      [true, false, false],
    );
  });
});

describe("readCompositionTemplates", () => {
  test("reads the two files a project's compositions come from", LIMIT, () => {
    const { root, thin } = readCompositionTemplates(TEMPLATE_DIR);
    assert.match(root, /<Composition/);
    assert.match(thin, /scenes\/scenes\.json/);
  });
});

describe("readText", () => {
  test("returns the text of a file", LIMIT, () => {
    const file = path.join(tempDir(), "f");
    fs.writeFileSync(file, CONTENT.standard);
    assert.equal(readText(file), CONTENT.standard);
  });
});

describe("assertDirectory", () => {
  test("passes a folder, and names a missing one and a file", LIMIT, () => {
    const dir = tempDir();
    const file = path.join(dir, "f");
    fs.writeFileSync(file, "");
    assertDirectory(dir, FOLDER.clips);
    assert.throws(
      () => assertDirectory(path.join(dir, PATHS.absent), FOLDER.clips),
      says(ERROR.folderMissing(FOLDER.clips, path.join(dir, PATHS.absent))),
    );
    assert.throws(
      () => assertDirectory(file, FOLDER.clips),
      says(ERROR.notAFolder(FOLDER.clips, file)),
    );
  });
});

describe("folderBytes", () => {
  test("adds the sizes of the files in every subfolder", LIMIT, () => {
    const dir = tempDir();
    fs.mkdirSync(path.join(dir, "a"));
    fs.writeFileSync(path.join(dir, "a", "f"), "12");
    fs.writeFileSync(path.join(dir, "g"), "345");
    assert.equal(folderBytes(dir), 5);
  });
});

describe("listNames", () => {
  test(
    "lists files and folders, and nothing for a missing folder",
    LIMIT,
    () => {
      const dir = tempDir();
      fs.mkdirSync(path.join(dir, "a"));
      fs.writeFileSync(path.join(dir, "f"), "");
      assert.deepEqual(listNames(dir).sort(), ["a", "f"]);
      assert.deepEqual(listNames(path.join(dir, PATHS.absent)), []);
    },
  );
});

describe("makeFolder", () => {
  test("makes the parents, and leaves an existing folder alone", LIMIT, () => {
    const folder = path.join(tempDir(), "a", "b");
    makeFolder(folder);
    fs.writeFileSync(path.join(folder, "f"), "");
    makeFolder(folder);
    assert.ok(fs.existsSync(path.join(folder, "f")));
  });
});

describe("makeTempFolder", () => {
  test("makes a new, empty folder each time", LIMIT, () => {
    const [a, b] = [1, 2].map(() => makeTempFolder(SCRATCH.folderPrefix));
    assert.notEqual(a, b);
    assert.deepEqual(fs.readdirSync(a), []);
    fs.rmSync(a, { recursive: true });
    fs.rmSync(b, { recursive: true });
  });
});

describe("applyStep", () => {
  test(
    "copies the Skills, keeping a Skill file the project changed",
    LIMIT,
    () => {
      const target = path.join(tempDir(), ".claude", "skills");
      const changed = path.join(target, FAKE_TEMPLATE.skill, "SKILL.md");
      fs.mkdirSync(path.dirname(changed), { recursive: true });
      fs.writeFileSync(changed, CONTENT.second);
      applyStep({ kind: "skills", target }, { skillsDir: fakeSkills() });
      assert.equal(fs.readFileSync(changed, "utf8"), CONTENT.second);
    },
  );
  test("copies every Skill into an empty folder", LIMIT, () => {
    const target = path.join(tempDir(), "skills");
    applyStep({ kind: "skills", target }, { skillsDir: fakeSkills() });
    assert.equal(
      fs.readFileSync(
        path.join(target, FAKE_TEMPLATE.skill, "SKILL.md"),
        "utf8",
      ),
      CONTENT.standard,
    );
  });
  test(
    "a template copied from a read-only install is writable by its owner",
    LIMIT,
    () => {
      const templateDir = fakeTemplate();
      const src = path.join(templateDir, "src");
      fs.chmodSync(path.join(src, "Root.tsx"), 0o444);
      fs.chmodSync(src, 0o555);
      const target = path.join(tempDir(), "remotion");
      try {
        applyStep({ kind: "template", target }, { templateDir });
      } finally {
        fs.chmodSync(src, 0o755);
      }
      for (const file of [target, path.join(target, "src", "Root.tsx")]) {
        assert.ok(fs.statSync(file).mode & 0o200, file);
      }
    },
  );
  test(
    "makes a folder, copies the monogram, and writes project.json once",
    LIMIT,
    () => {
      const dir = tempDir();
      const monogramFile = path.join(dir, SCRATCH.monogram);
      fs.writeFileSync(monogramFile, CONTENT.standard);
      const folder = path.join(dir, "public");
      applyStep({ kind: "folder", target: folder }, {});
      applyStep(
        { kind: "monogram", target: path.join(folder, "monogram.svg") },
        { monogramFile },
      );
      const json = {
        kind: "project-json",
        target: path.join(folder, PROJECT_FILE),
        content: CONTENT.second,
      };
      applyStep(json, {});
      assert.equal(
        fs.readFileSync(path.join(folder, "monogram.svg"), "utf8"),
        CONTENT.standard,
      );
      assert.throws(() => applyStep(json, {}));
      assert.throws(
        () => applyStep({ kind: "bogus", target: folder }, {}),
        says(ERROR.unknownPlanStep("bogus")),
      );
    },
  );
  test(
    "copies the template without node_modules/, and keeps a file already there",
    LIMIT,
    () => {
      const target = path.join(tempDir(), "remotion");
      fs.mkdirSync(target);
      fs.writeFileSync(
        path.join(target, FAKE_TEMPLATE.handWritten),
        CONTENT.second,
      );
      applyStep({ kind: "template", target }, { templateDir: fakeTemplate() });
      assert.equal(
        fs.readFileSync(path.join(target, FAKE_TEMPLATE.handWritten), "utf8"),
        CONTENT.second,
      );
      assert.ok(!fs.existsSync(path.join(target, "node_modules")));
    },
  );
});

describe("copyFile", () => {
  test("copies the bytes", LIMIT, () => {
    const dir = tempDir();
    fs.writeFileSync(path.join(dir, "a"), CONTENT.standard);
    copyFile(path.join(dir, "a"), path.join(dir, "b"));
    assert.equal(
      fs.readFileSync(path.join(dir, "b"), "utf8"),
      CONTENT.standard,
    );
  });
});

describe("copyFolder", () => {
  test("copies a folder with its nested files", LIMIT, () => {
    const dir = tempDir();
    fs.mkdirSync(path.join(dir, "a", "data"), { recursive: true });
    fs.writeFileSync(path.join(dir, "a", "data", "f"), CONTENT.standard);
    copyFolder(path.join(dir, "a"), path.join(dir, "b"));
    assert.equal(
      fs.readFileSync(path.join(dir, "b", "data", "f"), "utf8"),
      CONTENT.standard,
    );
  });
  test("refuses a target that exists, and keeps its file", LIMIT, () => {
    const dir = tempDir();
    fs.mkdirSync(path.join(dir, "a"));
    fs.writeFileSync(path.join(dir, "a", "f"), CONTENT.standard);
    fs.mkdirSync(path.join(dir, "b"));
    fs.writeFileSync(path.join(dir, "b", "f"), CONTENT.second);
    assert.throws(() => copyFolder(path.join(dir, "a"), path.join(dir, "b")));
    assert.equal(
      fs.readFileSync(path.join(dir, "b", "f"), "utf8"),
      CONTENT.second,
    );
  });
});

describe("makePlainFiles", () => {
  test("gives a file mode 644", LIMIT, () => {
    const file = path.join(tempDir(), "f");
    fs.writeFileSync(file, "", { mode: 0o755 });
    makePlainFiles(file);
    assert.equal(fs.statSync(file).mode & 0o777, 0o644);
  });
  test("gives nested files 644 and folders 755", LIMIT, () => {
    const dir = tempDir();
    fs.mkdirSync(path.join(dir, "data"), { mode: 0o700 });
    fs.writeFileSync(path.join(dir, "data", "f"), "", { mode: 0o755 });
    makePlainFiles(dir);
    assert.equal(fs.statSync(path.join(dir, "data")).mode & 0o777, 0o755);
    assert.equal(fs.statSync(path.join(dir, "data", "f")).mode & 0o777, 0o644);
  });
});

describe("filesUnder", () => {
  test("lists every file at every depth, sorted, and no folder", LIMIT, () => {
    const dir = tempDir();
    fs.mkdirSync(path.join(dir, "data"));
    fs.writeFileSync(path.join(dir, "z"), "");
    fs.writeFileSync(path.join(dir, "data", "a"), "");
    assert.deepEqual(filesUnder(dir), [path.join("data", "a"), "z"]);
  });
});

describe("sameContent", () => {
  /** Return a folder holding `files`, an object of names and texts. */
  function folderOf(files) {
    const dir = tempDir();
    for (const [name, text] of Object.entries(files)) {
      fs.writeFileSync(path.join(dir, name), text);
    }

    return dir;
  }
  test(
    "two files with the same bytes match, and other bytes don't",
    LIMIT,
    () => {
      const dir = folderOf({
        a: CONTENT.standard,
        b: CONTENT.standard,
        c: CONTENT.second,
      });
      assert.equal(sameContent(path.join(dir, "a"), path.join(dir, "b")), true);
      assert.equal(
        sameContent(path.join(dir, "a"), path.join(dir, "c")),
        false,
      );
    },
  );
  test("two folders match only with the same names and bytes", LIMIT, () => {
    const first = folderOf({ f: CONTENT.standard });
    assert.equal(sameContent(first, folderOf({ f: CONTENT.standard })), true);
    assert.equal(sameContent(first, folderOf({ f: CONTENT.second })), false);
    assert.equal(sameContent(first, folderOf({ g: CONTENT.standard })), false);
    assert.equal(
      sameContent(first, folderOf({ f: CONTENT.standard, g: "" })),
      false,
    );
  });
});

describe("move", () => {
  test("renames a folder with what it holds", LIMIT, () => {
    const dir = tempDir();
    fs.mkdirSync(path.join(dir, "a"));
    fs.writeFileSync(path.join(dir, "a", "f"), "");
    move(path.join(dir, "a"), path.join(dir, "b"));
    assert.deepEqual(fs.readdirSync(dir), ["b"]);
  });
});

describe("remove", () => {
  test(
    "deletes a folder with what it holds, and accepts a missing one",
    LIMIT,
    () => {
      const dir = tempDir();
      fs.mkdirSync(path.join(dir, "a"));
      fs.writeFileSync(path.join(dir, "a", "f"), "");
      remove(path.join(dir, "a"));
      remove(path.join(dir, PATHS.absent));
      assert.deepEqual(fs.readdirSync(dir), []);
    },
  );
});

describe("renameAll", () => {
  test("swaps two names without one overwriting the other", LIMIT, () => {
    const dir = tempDir();
    const [first, second] = [CLIPS.unlabeled, CLIPS.secondUnlabeled];
    fs.writeFileSync(path.join(dir, first), CONTENT.standard);
    fs.writeFileSync(path.join(dir, second), CONTENT.second);
    renameAll(dir, [
      { from: first, to: second },
      { from: second, to: first },
    ]);
    assert.equal(
      fs.readFileSync(path.join(dir, first), "utf8"),
      CONTENT.second,
    );
  });
  test(
    "refuses a target that appeared, and names where the file waits",
    LIMIT,
    () => {
      const dir = tempDir();
      fs.writeFileSync(path.join(dir, "a"), "a");
      fs.writeFileSync(path.join(dir, "b"), "b");
      assert.throws(
        () => renameAll(dir, [{ from: "a", to: "b" }]),
        AceWeaverError,
      );
      assert.equal(fs.readFileSync(path.join(dir, "b"), "utf8"), "b");
    },
  );
});

describe("renameCase", () => {
  test("changes only the capitals of a name", LIMIT, () => {
    const dir = tempDir();
    fs.writeFileSync(path.join(dir, CLIPS.capitalized), CONTENT.standard);
    renameCase(dir, CLIPS.capitalized, CLIPS.standard);
    assert.deepEqual(fs.readdirSync(dir), [CLIPS.standard]);
  });
});

describe("projectTestFiles", () => {
  test(
    "lists the test_*.mjs files in order, and none without the folder",
    LIMIT,
    () => {
      const remotion = tempDir();
      assert.deepEqual(projectTestFiles(remotion), []);
      fs.mkdirSync(path.join(remotion, "tests"));
      for (const name of [...SCRATCH.testFiles, SCRATCH.notTest]) {
        fs.writeFileSync(path.join(remotion, "tests", name), "");
      }
      assert.deepEqual(projectTestFiles(remotion), [
        "test_a.mjs",
        "test_b.mjs",
      ]);
    },
  );
});

describe("searchText", () => {
  test(
    "names the file and line of each hit, and skips media and dot folders",
    LIMIT,
    () => {
      const dir = tempDir();
      fs.writeFileSync(
        path.join(dir, SCRATCH.markdown),
        `x\n${DERIVED.compId}\n`,
      );
      fs.writeFileSync(path.join(dir, CLIPS.standard), DERIVED.compId);
      fs.mkdirSync(path.join(dir, ".cache"));
      fs.writeFileSync(path.join(dir, ".cache", "f"), DERIVED.compId);
      assert.deepEqual(searchText(dir, new RegExp(DERIVED.compId)), [
        `note.md:2: ${DERIVED.compId}`,
      ]);
    },
  );
});

describe("symlinksUnder", () => {
  test("names each link, and none for a missing folder", LIMIT, () => {
    const dir = tempDir();
    fs.symlinkSync(PATHS.target, path.join(dir, SCRATCH.link));
    fs.writeFileSync(path.join(dir, "f"), "");
    assert.deepEqual(symlinksUnder(dir), ["link"]);
    assert.deepEqual(symlinksUnder(path.join(dir, PATHS.absent)), []);
  });
});
