import assert from "node:assert/strict";
import test from "node:test";
import { parseItemScope, validateItemScope } from "../lib/pipeline/item-scope";

test("explicit repair scope cannot silently expand on empty, unknown or mistyped IDs", () => {
  assert.equal(parseItemScope([]), undefined);
  const scope = parseItemScope(["--ids=a,b"]);
  assert.deepEqual([...scope!], ["a", "b"]);
  validateItemScope(scope, [{ id: "a" }, { id: "b" }, { id: "untouched" }]);
  assert.throws(() => validateItemScope(scope, [{ id: "a" }]));
  for (const args of [["--ids="], ["--id=a"], ["--ids=a,"], ["--ids=a,a"], ["--ids=a", "--ids=b"], ["--ids= a"]]) assert.throws(() => parseItemScope(args));
});
