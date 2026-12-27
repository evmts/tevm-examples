namespace ExampleChecks

/- One package at a time, after selecting published TEVM dependencies and
   trimming the ranges. The natural number denotes an occurrence (a directory
   and section in traversal order). Retaining the occurrence also preserves
   every later conflicting declaration, including repeated range strings. -/
abbrev Declaration := Nat × String

def conflictsWith (base : String) (entries : List Declaration) : List Declaration :=
  entries.filter fun item => item.2 != base

def rangeConflicts : List Declaration → List Declaration
  | [] => []
  | first :: rest => conflictsWith first.2 rest

theorem conflict_iff (first item : Declaration) (rest : List Declaration) :
    item ∈ rangeConflicts (first :: rest) ↔ item ∈ rest ∧ item.2 ≠ first.2 := by
  simp [rangeConflicts, conflictsWith]

/-- A clean scan is equivalent to global agreement with the initial declaration. -/
theorem clean_iff_agree (first : Declaration) (rest : List Declaration) :
    rangeConflicts (first :: rest) = [] ↔ ∀ item ∈ rest, item.2 = first.2 := by
  constructor
  · intro clean item mem
    by_cases diff : item.2 = first.2
    · exact diff
    have found := (conflict_iff first item rest).mpr ⟨mem, diff⟩
    rw [clean] at found
    cases found
  · intro agree
    cases h : rangeConflicts (first :: rest) with
    | nil => rfl
    | cons x xs =>
      have found : x ∈ rangeConflicts (first :: rest) := by rw [h]; exact .head _
      have bad := (conflict_iff first x rest).mp found
      exact False.elim (bad.2 (agree x bad.1))

/-- No two consumers of the package can disagree after a passing scan. -/
theorem clean_pairwise (entries : List Declaration) (clean : rangeConflicts entries = [])
    (x y : Declaration) (hx : x ∈ entries) (hy : y ∈ entries) : x.2 = y.2 := by
  cases entries with
  | nil => cases hx
  | cons first rest =>
    have agree : ∀ item ∈ first :: rest, item.2 = first.2 := by
      intro item mem
      rcases List.mem_cons.mp mem with rfl | h
      · rfl
      · exact (clean_iff_agree first rest).mp clean item h
    exact (agree x hx).trans (agree y hy).symm

/-- Splitting a scan preserves diagnostic order when both runs use the original baseline. -/
theorem conflict_batches (first : Declaration) (a b : List Declaration) :
    rangeConflicts (first :: (a ++ b)) =
      rangeConflicts (first :: a) ++ conflictsWith first.2 b := by
  simp [rangeConflicts, conflictsWith, List.filter_append]

theorem conflict_append_equal (first item : Declaration) (rest : List Declaration)
    (same : item.2 = first.2) :
    rangeConflicts (first :: (rest ++ [item])) = rangeConflicts (first :: rest) := by
  rw [conflict_batches]
  simp [conflictsWith, same]

theorem conflict_append_different (first item : Declaration) (rest : List Declaration)
    (diff : item.2 ≠ first.2) :
    rangeConflicts (first :: (rest ++ [item])) = rangeConflicts (first :: rest) ++ [item] := by
  rw [conflict_batches]
  simp [conflictsWith, diff]

theorem earlier_conflict_survives (first item : Declaration) (rest later : List Declaration)
    (bad : item ∈ rangeConflicts (first :: rest)) :
    item ∈ rangeConflicts (first :: (rest ++ later)) := by
  rw [conflict_batches]
  exact List.mem_append.mpr (Or.inl bad)

theorem conflict_count_bound (first : Declaration) (rest : List Declaration) :
    (rangeConflicts (first :: rest)).length ≤ rest.length := by
  unfold rangeConflicts conflictsWith
  exact List.length_filter_le _ _

example : rangeConflicts [(0, "^1"), (1, "^2"), (2, "^2"), (3, "^1")] =
    [(1, "^2"), (2, "^2")] := by decide

end ExampleChecks
