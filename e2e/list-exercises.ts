// Prints the ids of every exercise as JSON; run with plain Node (type stripping), so the
// robot's specs get the same list the app plays without loading the app's sources.

const { GENERATORS } = await import('../src/math-core/generators/index.ts');
console.log(JSON.stringify(GENERATORS.map((g: { id: string }) => g.id)));
