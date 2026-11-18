// The provider-facing half of a tool schema. pi sends `parameters` unchanged unless the tool opts
// into JSON-schema constrained sampling, and some destinations compile every schema strictly:
// the ChatGPT/Codex backend behind gpt-6.2 rejects `uniqueItems` with
// "Unimplemented keys: [\"uniqueItems\"]. Compilation limits apply to all strict schemas".
// Keep the catalog inside the union of what strict tool compilers implement, and enforce the
// constraints TypeBox would have checked in execute() instead.
export const unsupportedSchemaKeywords = new Set([
  // Rejected by a real endpoint; see docs/compatibility.md.
  "uniqueItems",
  // Not implemented by strict tool compilers, so they cannot carry semantics for the model.
  "contains", "minContains", "maxContains", "propertyNames",
  "dependentSchemas", "dependentRequired",
  "unevaluatedProperties", "unevaluatedItems",
  "if", "then", "else", "not", "$dynamicRef", "$dynamicAnchor",
]);

// Google's function schemas reject these; pi-ai's StringEnum exists to avoid them.
const nonPortableCombinators = new Set(["anyOf", "oneOf", "const"]);
const schemaMaps = new Set(["properties", "patternProperties", "$defs", "definitions"]);

export function portableSchemaProblems(schema, path = "#") {
  if (Array.isArray(schema)) return schema.flatMap((value, index) => portableSchemaProblems(value, `${path}[${index}]`));
  if (!schema || typeof schema !== "object") return [];
  const problems = [];
  for (const [keyword, value] of Object.entries(schema)) {
    const at = `${path}.${keyword}`;
    if (keyword.startsWith("~")) problems.push(`${at}: TypeBox internal marker leaked`);
    else if (unsupportedSchemaKeywords.has(keyword)) problems.push(`${at}: ${keyword} is not implemented by strict tool schemas`);
    else if (nonPortableCombinators.has(keyword)) problems.push(`${at}: ${keyword} is not portable across providers`);
    if (schemaMaps.has(keyword) && value && typeof value === "object")
      for (const [name, child] of Object.entries(value)) problems.push(...portableSchemaProblems(child, `${at}.${name}`));
    else problems.push(...portableSchemaProblems(value, at));
  }
  return problems;
}
