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

theorem successful_asset_batches_compose (left right : List Nat)
    (leftOk : assetsPass left = true) (rightOk : assetsPass right = true) :
    assetsPass (left ++ right) = true := by
  obtain ⟨nonempty, passed⟩ := Bool.and_eq_true_iff.mp leftOk
  have rest := (Bool.and_eq_true_iff.mp rightOk).2
  cases left with
  | nil => contradiction
  | cons head tail =>
    exact Bool.and_eq_true_iff.mpr ⟨rfl, by rw [List.all_append, passed, rest]; rfl⟩

#print axioms successful_asset_batches_compose

end ExampleChecks
