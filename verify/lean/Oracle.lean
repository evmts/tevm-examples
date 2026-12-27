import ExampleChecks.Manifest
import ExampleChecks.Ranges

open ExampleChecks

/-- Exhaustively enumerate availability for each required command. -/
def manifestRows : IO Unit := do
  for mask in List.range (2 ^ requiredScripts.length) do
    let present := fun name => mask.testBit (requiredScripts.idxOf name)
    IO.println (String.intercalate "," (missingScripts present))

/-- One of four different dependency sections at each position. Absent and
    rejected declarations both disappear before the per-package scan. -/
def declaration (mask i : Nat) : Option Declaration :=
  match (mask / (4 ^ i)) % 4 with
  | 2 => some (i, "^1")
  | 3 => some (i, "^2")
  | _ => none

def rangeRows : IO Unit := do
  for mask in List.range (4 ^ 4) do
    let entries := (List.range 4).filterMap (declaration mask)
    let conflicts := (rangeConflicts entries).map (fun item => toString item.1)
    IO.println (String.intercalate "," conflicts)

def main (args : List String) : IO Unit :=
  if args == ["ranges"] then rangeRows else manifestRows
