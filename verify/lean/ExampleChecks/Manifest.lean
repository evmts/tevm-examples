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

namespace ExampleChecks

theorem missing_none_iff (present : String → Bool) :
    missingScripts present = [] ↔ ∀ name ∈ requiredScripts, present name = true := by
  constructor
  · intro clean name required
    cases h : present name with
    | true => rfl
    | false =>
      have bad := (reported_iff present name).mpr ⟨required, h⟩
      rw [clean] at bad
      cases bad
  · intro allPresent
    cases h : missingScripts present with
    | nil => rfl
    | cons x xs =>
      have found : x ∈ missingScripts present := by rw [h]; exact .head _
      have bad := (reported_iff present x).mp found
      have ok := allPresent x bad.1
      rw [bad.2] at ok
      cases ok

/-- Adding available commands cannot introduce a new missing-script diagnostic. -/
theorem repairs_monotone (before after : String → Bool)
    (kept : ∀ name, before name = true → after name = true)
    (name : String) (missing : name ∈ missingScripts after) :
    name ∈ missingScripts before := by
  have bad := (reported_iff after name).mp missing
  refine (reported_iff before name).mpr ⟨bad.1, ?_⟩
  cases h : before name with
  | false => rfl
  | true =>
    have ok := kept name h
    rw [bad.2] at ok
    cases ok

/-- A single repair removes precisely the diagnostic for the fixed command. -/
theorem repair_exact (present : String → Bool) (fixed name : String) :
    name ∈ missingScripts (fun key => if key = fixed then true else present key) ↔
      name ∈ missingScripts present ∧ name ≠ fixed := by
  by_cases h : name = fixed <;> simp [reported_iff, h]

theorem script_diagnostics_unique (present : String → Bool) : (missingScripts present).Nodup := by
  have allUnique : requiredScripts.Nodup := by decide
  exact allUnique.filter _

end ExampleChecks
