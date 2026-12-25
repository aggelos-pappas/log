import «methods.table»

/-! Facts about the table alone, so a change to decisions.ts doesn't check them again. -/

/-- A number for a name: equal names have equal numbers, so different numbers mean different names. -/
def nameKey (name : String) : Nat := name.toList.foldl (fun sum c => sum * 128 + c.toNat) 1

theorem nodup_of_keys {names : List String} (keys : (names.map nameKey).Nodup) : names.Nodup := by
  rw [List.nodup_iff_pairwise_ne, List.pairwise_map] at keys
  exact List.nodup_iff_pairwise_ne.mpr (keys.imp fun differ same => differ (congrArg nameKey same))

/-- No two methods share a path. -/
theorem no_two_methods_share_a_path : (sdkMethods.map (·.path)).Nodup :=
  nodup_of_keys (by decide +kernel)

/-- No two methods call the same tool. -/
theorem no_two_methods_share_a_tool : (sdkMethods.map (·.tool)).Nodup :=
  nodup_of_keys (by decide +kernel)

/-- The method the table lists at a path. -/
def methodAt (path : String) : Option SdkMethod := sdkMethods.find? (·.path == path)

theorem find_by_path : ∀ {methods : List SdkMethod}, (methods.map (·.path)).Nodup →
    ∀ m ∈ methods, methods.find? (·.path == m.path) = some m
  | [], _, _, among => by cases among
  | first :: rest, unique, m, among => by
    rw [List.map_cons, List.nodup_cons] at unique
    rcases List.mem_cons.mp among with same | later
    · simp [same]
    · have differs : first.path ≠ m.path := fun same => unique.1 (same ▸ List.mem_map_of_mem later)
      rw [List.find?_cons_of_neg (by simpa using differs)]
      exact find_by_path unique.2 m later

/-- Each path leads to its own method. -/
theorem each_path_leads_to_its_method (m : SdkMethod) (listed : m ∈ sdkMethods) : methodAt m.path = some m :=
  find_by_path no_two_methods_share_a_path m listed

/-- Every live method must be confirmed, but for `repl`, where log's server decides from the action. -/
theorem live_methods_must_be_confirmed : ∀ m ∈ sdkMethods, m.live = true → m.confirm = true ∨ m.tool = "repl" := by
  decide +kernel
