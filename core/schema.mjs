// This file checks a value against a JSON Schema. Node has no JSON Schema
// checker, so this one implements only the keywords `scene_schema.json` uses.
// Any other keyword throws, so the schema can't quietly grow past what is
// checked.

import { ERROR, PROBLEM } from "../log_strings.mjs";

// Keywords That Describe the Schema and Check Nothing
export const SCHEMA_ANNOTATIONS = new Set([
  "definitions",
  "description",
  "$schema",
  "title",
]);

// Keywords That `schemaProblems()` Checks
export const SCHEMA_KEYWORDS = new Set([
  "additionalProperties",
  "allOf",
  "enum",
  "if",
  "items",
  "maximum",
  "maxItems",
  "minimum",
  "minItems",
  "pattern",
  "properties",
  "$ref",
  "required",
  "then",
  "type",
]);

/**
 * Return every way `value` breaks `rule`, each naming the path to the bad
 * value.
 */
export function schemaProblems(schema, value, rule = schema, where = "file") {
  const problems = [];
  const fail = (message) => problems.push(`${where} ${message}`);
  for (const keyword of Object.keys(rule)) {
    if (!SCHEMA_ANNOTATIONS.has(keyword) && !SCHEMA_KEYWORDS.has(keyword)) {
      throw new Error(ERROR.schemaKeyword(keyword));
    }
  }
  const check = (child, item, at) => schemaProblems(schema, item, child, at);
  if (rule.$ref) {
    const match = /^#\/definitions\/(\w+)$/.exec(rule.$ref);
    if (!match) {
      throw new Error(ERROR.schemaReference(rule.$ref));
    }

    return check(schema.definitions[match[1]], value, where);
  }
  if (rule.type) {
    const types = [rule.type].flat();
    const actual = typeOf(value);
    const fits =
      types.includes(actual) ||
      (actual === "integer" && types.includes("number"));
    if (!fits) {
      return [`${where} ${PROBLEM.wrongType(actual, types)}`];
    }
  }
  if (rule.enum && !rule.enum.some((option) => option === value)) {
    fail(PROBLEM.notOneOf(JSON.stringify(value), rule.enum));
  }
  if (rule.pattern && !new RegExp(rule.pattern).test(value)) {
    fail(PROBLEM.noMatch(JSON.stringify(value), rule.pattern));
  }
  if (rule.minimum !== undefined && value < rule.minimum) {
    fail(PROBLEM.below(value, rule.minimum));
  }
  if (rule.maximum !== undefined && value > rule.maximum) {
    fail(PROBLEM.above(value, rule.maximum));
  }
  if (Array.isArray(value)) {
    if (rule.minItems !== undefined && value.length < rule.minItems) {
      fail(PROBLEM.tooFewItems(value.length, rule.minItems));
    }
    if (rule.maxItems !== undefined && value.length > rule.maxItems) {
      fail(PROBLEM.tooManyItems(value.length, rule.maxItems));
    }
    if (rule.items) {
      value.forEach((item, i) =>
        problems.push(...check(rule.items, item, `${where}[${i}]`)),
      );
    }
  }
  if (typeOf(value) === "object") {
    for (const key of rule.required ?? []) {
      if (!(key in value)) {
        fail(PROBLEM.noKey(key));
      }
    }
    for (const [key, child] of Object.entries(value)) {
      const childRule = rule.properties?.[key];
      if (childRule) {
        problems.push(...check(childRule, child, `${where}.${key}`));
      } else if (rule.additionalProperties === false && rule.properties) {
        fail(PROBLEM.unknownKey(key));
      }
    }
  }
  for (const part of rule.allOf ?? []) {
    if (check(part.if, value, where).length === 0 && part.then) {
      problems.push(...check(part.then, value, where));
    }
  }

  return problems;
}

function typeOf(value) {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  if (Number.isInteger(value)) {
    return "integer";
  }

  return typeof value;
}
