namespace ExampleChecks

def requiredScripts : List String := ["build", "dev", "test", "test:e2e", "typecheck"]

/-- The required-script loop reports every missing or blank command in declaration order. -/
def missingScripts (present : String → Bool) : List String :=
  requiredScripts.filter (fun script => !(present script))

theorem reported_iff (present : String → Bool) (name : String) :
    name ∈ missingScripts present ↔ name ∈ requiredScripts ∧ present name = false := by
  simp [missingScripts]

theorem removing_required_is_detected (present : String → Bool) (name : String)
    (required : name ∈ requiredScripts) :
    name ∈ missingScripts (fun key => if key = name then false else present key) := by
  exact (reported_iff _ _).2 ⟨required, by simp⟩

example : missingScripts (fun _ => true) = [] := by decide

end ExampleChecks
