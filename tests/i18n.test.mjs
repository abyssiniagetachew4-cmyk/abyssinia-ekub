import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import { createTranslator } from "next-intl";
import en from "../messages/en.json" with { type: "json" };
import am from "../messages/am.json" with { type: "json" };

test("English and Amharic match, with the same ICU arguments and localized errors", () => {
  const args = text => [...text.matchAll(/\{(\w+)[,}]/g)].map(m => m[1]).sort();
  function compare(left, right) {
    assert.deepEqual(Object.keys(left).sort(), Object.keys(right).sort());
    for (const [key, value] of Object.entries(left)) {
      if (typeof value === "object") compare(value, right[key]);
      else {
        assert.deepEqual(args(value), args(right[key]), key);
        if (!["english", "example"].includes(key)) assert.match(right[key], /\p{Script=Ethiopic}/u, key);
      }
    }
  }
  compare(en, am);
  for (const [locale, messages, expected] of [["en", en, "300.15 ETB"], ["am", am, "300.15 ብር"]]) {
    const t = createTranslator({ locale, messages, onError(error) { throw error; } });
    assert.equal(t("money", { amount: "300.15" }), expected);
    for (const [key, value] of Object.entries(messages)) {
      if (typeof value === "string")
        t(key, Object.fromEntries(args(value).map(name => [name, "1"])));
    }
    for (const key of Object.keys(messages.errors)) assert.ok(t("errors." + key, { limit: 1 }));
  }
});

test("no literal interface copy or unknown translation keys in app source", () => {
  const issues = [];
  for (const path of readdirSync("src", { recursive: true }).filter(p => /\.tsx?$/.test(p))) {
    const file = ts.createSourceFile(path, readFileSync("src/" + path, "utf8"), ts.ScriptTarget.Latest, true);
    function check(node) {
      const report = () => issues.push(path + " " + node.getText(file).trim());
      if (ts.isJsxText(node) && /\p{L}/u.test(node.text)) report();
      if (ts.isStringLiteralLike(node)) {
        const value = node.text;
        const parent = node.parent;
        if (ts.isJsxAttribute(parent) && ["title","placeholder","alt","aria-label","label"].includes(parent.name.getText())) report();
        if (ts.isCallExpression(parent) && parent.expression.getText() === "t" &&
            !value.startsWith("errors.") && !Object.hasOwn(en,value)) report();
        if (value.startsWith("errors.") && !Object.hasOwn(en.errors,value.slice(7))) report();
        if (/\p{L}/u.test(value) && (ts.isReturnStatement(parent) || ts.isConditionalExpression(parent)) &&
            !/^(?:[/?]|errors\.)/.test(value) && !Object.hasOwn(en, value) &&
            !["en","am","new-password","current-password"].includes(value)) report();
        if (/\p{L}\s+\p{L}/u.test(value) && !["use client","use server","Noto Sans Ethiopic Variable"].includes(value)) report();
      }
      ts.forEachChild(node, check);
    }
    check(file);
  }
  assert.deepEqual(issues, []);
});
