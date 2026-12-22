// Asks a person a question on the terminal.

import fs from "node:fs";

/** Return the answer when nobody can be asked: the default, yes. */
export function noKeyboard() {
  return { yes: true, keyboard: false };
}

/**
 * Ask a yes-or-no question. An empty answer takes `fallback`, the default the
 * question shows in capitals. Without a terminal nobody is asked and `fallback`
 * stands, so an unattended run deletes nothing (`[y/N]`) and adds to a list
 * (`[Y/n]`).
 */
export function terminalAsk(question, stdout, fallback) {
  const { answer, keyboard } = terminalLine(question, stdout);
  if (!keyboard) {
    return { yes: fallback, keyboard: false };
  }
  const word = answer.toLowerCase();
  if (word === "") {
    return { yes: fallback, keyboard: true };
  }

  return { yes: word === "y" || word === "yes", keyboard: true };
}

/**
 * Read one line from the terminal after printing `question`. Returns
 * `{ answer, keyboard }`, with `keyboard: false` and no answer when no terminal
 * is attached, so a caller can take its default.
 *
 * The line is read from `/dev/tty`, never from file descriptor 0. Node puts
 * standard input in non-blocking mode on a terminal, so a read of fd 0 fails at
 * once with `EAGAIN` before a person has typed anything; reading it would treat
 * every terminal as having no keyboard.
 */
export function terminalLine(
  question,
  stdout,
  { isTTY = process.stdin.isTTY, ttyPath = "/dev/tty" } = {},
) {
  if (!isTTY) {
    return { answer: undefined, keyboard: false };
  }
  let fd;
  try {
    fd = fs.openSync(ttyPath, "r");
  } catch {
    return { answer: undefined, keyboard: false };
  }
  stdout.write(question);
  try {
    let line = "";
    const buffer = Buffer.alloc(1024);

    // A line can arrive in several reads; stop at the newline or at the end.
    for (;;) {
      const read = fs.readSync(fd, buffer, 0, buffer.length, null);
      if (read === 0) {
        break;
      }
      line += buffer.toString("utf8", 0, read);
      if (line.includes("\n")) {
        break;
      }
    }

    return { answer: line.split("\n")[0].trim(), keyboard: true };
  } catch {
    return { answer: undefined, keyboard: false };
  } finally {
    fs.closeSync(fd);
  }
}
