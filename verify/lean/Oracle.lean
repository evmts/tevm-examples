import ExampleChecks.Manifest

open ExampleChecks

/-- Exhaustively enumerate availability for each required command. -/
def main : IO Unit := do
  for mask in List.range (2 ^ requiredScripts.length) do
    let present := fun name => mask.testBit (requiredScripts.idxOf name)
    IO.println (String.intercalate "," (missingScripts present))
