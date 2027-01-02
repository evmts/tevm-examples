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

/- Model the shared map in checkTevmRangeConsistency. As above, inputs have
   already passed the name and range checks. A diagnostic records both the
   conflicting occurrence and the original declaration it cites. -/
abbrev Baselines := String → Option Declaration
abbrev RangeIssue := Declaration × Declaration

def scanRanges (first : Baselines) : List (String × Declaration) → List (String × RangeIssue)
  | [] => []
  | (key, item) :: rest =>
    match first key with
    | none => scanRanges (fun k => if k = key then some item else first k) rest
    | some base =>
      if item.2 = base.2 then scanRanges first rest
      else (key, item, base) :: scanRanges first rest

def forPackage {α : Type} (name : String) (xs : List (String × α)) : List α :=
  xs.filterMap (fun entry => if entry.1 = name then some entry.2 else none)

def citedConflicts : List Declaration → List RangeIssue
  | [] => []
  | base :: rest => (rangeConflicts (base :: rest)).map (fun item => (item, base))

/-- At any cut in the scan, a package's remaining diagnostics are exactly
    those of the independent single-package model with its saved baseline
    prepended. List equality preserves order, repeats and both locations. -/
theorem scan_projection (name : String) (entries : List (String × Declaration)) (first : Baselines) :
    forPackage name (scanRanges first entries) =
      citedConflicts ((first name).toList ++ forPackage name entries) := by
  induction entries generalizing first with
  | nil =>
    cases first name <;> simp [scanRanges, forPackage, citedConflicts, rangeConflicts, conflictsWith]
  | cons entry rest ih =>
    obtain ⟨key, item⟩ := entry
    unfold forPackage at ih ⊢
    by_cases same : key = name
    · subst key
      cases h : first name with
      | none => simp [scanRanges, h, ih]
      | some base =>
        by_cases eq : item.2 = base.2 <;>
          simp [scanRanges, h, ih, citedConflicts, rangeConflicts, conflictsWith, eq]
    · cases h : first key with
      | none => simp [scanRanges, h, same, Ne.symm same, ih]
      | some base =>
        by_cases eq : item.2 = base.2 <;> simp [scanRanges, h, eq, same, ih]

theorem interleaved_conflicts (name : String) (entries : List (String × Declaration)) :
    forPackage name (scanRanges (fun _ => none) entries) =
      citedConflicts (forPackage name entries) := by
  simpa using scan_projection name entries (fun _ => none)

/-- Projection alone would permit regrouping errors by package. The offending
    occurrences must also form a subsequence of the original traversal. -/
theorem scan_preserves_order (entries : List (String × Declaration)) (first : Baselines) :
    ((scanRanges first entries).map (fun issue => (issue.1, issue.2.1))).Sublist entries := by
  induction entries generalizing first with
  | nil => exact .slnil
  | cons entry rest ih =>
    obtain ⟨key, item⟩ := entry
    rw [scanRanges]
    split
    · exact .cons _ (ih _)
    · split
      · exact .cons _ (ih _)
      · exact .cons_cons _ (ih _)

end ExampleChecks
