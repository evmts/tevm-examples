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
