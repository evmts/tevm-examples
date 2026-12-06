; Loop cut point: n successfully fetched assets, and their returned statuses.
(set-logic AUFLIA)
(declare-const statuses (Array Int Int))
(declare-const n Int)
(declare-const code Int)
(declare-const i Int)
(assert (>= n 0))
(assert (forall ((k Int)) (=> (and (<= 0 k) (< k n)) (= (select statuses k) 200))))
(assert (= code 200))
(check-sat)
; Appending one response that passes the smoke check preserves the invariant.
(assert (and (<= 0 i) (< i (+ n 1)) (distinct (select (store statuses n code) i) 200)))
(check-sat)
