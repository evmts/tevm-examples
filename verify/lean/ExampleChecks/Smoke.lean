namespace ExampleChecks

/-- Statuses of the same-origin assets fetched after the page and marker checks succeed. -/
def assetsPass (statuses : List Nat) : Bool :=
  !statuses.isEmpty && statuses.all (· == 200)

theorem successful_assets_are_200 (statuses : List Nat) (ok : assetsPass statuses = true)
    (code : Nat) (fetched : code ∈ statuses) : code = 200 := by
  have allOk : statuses.all (· == 200) = true := (Bool.and_eq_true_iff.mp ok).2
  simpa using List.all_eq_true.mp allOk code fetched

theorem empty_page_assets_fail : assetsPass [] = false := rfl

example : assetsPass [200, 200] = true := by decide

end ExampleChecks

namespace ExampleChecks

theorem assets_pass_iff (xs : List Nat) :
    assetsPass xs = true ↔ xs ≠ [] ∧ ∀ status ∈ xs, status = 200 := by
  cases xs with
  | nil => simp [assetsPass]
  | cons x xs => simp [assetsPass, List.all_eq_true]

theorem failed_asset_blocks_page (xs : List Nat) (code : Nat) (mem : code ∈ xs)
    (bad : code ≠ 200) : assetsPass xs = false := by
  cases h : assetsPass xs with
  | false => rfl
  | true => exact False.elim (bad (successful_assets_are_200 xs h code mem))

theorem success_independent_of_asset_order (xs ys : List Nat) (same : ∀ n, n ∈ xs ↔ n ∈ ys)
    (ok : assetsPass xs = true) : assetsPass ys = true := by
  obtain ⟨ne, allOk⟩ := (assets_pass_iff xs).mp ok
  refine (assets_pass_iff ys).mpr ⟨?_, fun n mem => allOk n ((same n).mpr mem)⟩
  cases xs with
  | nil => exact False.elim (ne rfl)
  | cons x xs =>
    intro empty
    have found := (same x).mp (List.Mem.head _)
    rw [empty] at found
    cases found

theorem appending_success (xs : List Nat) :
    assetsPass (xs ++ [200]) = true ↔ ∀ n ∈ xs, n = 200 := by
  simp [assetsPass, List.all_eq_true]

theorem successful_batches (xs ys : List Nat) (left : assetsPass xs = true)
    (right : assetsPass ys = true) : assetsPass (xs ++ ys) = true := by
  have hx := (assets_pass_iff xs).mp left
  have hy := (assets_pass_iff ys).mp right
  refine (assets_pass_iff _).mpr ⟨?_, ?_⟩
  · cases xs with
    | nil => exact False.elim (hx.1 rfl)
    | cons x xs => simp
  · intro n mem
    rcases List.mem_append.mp mem with a | b
    · exact hx.2 n a
    · exact hy.2 n b

end ExampleChecks
