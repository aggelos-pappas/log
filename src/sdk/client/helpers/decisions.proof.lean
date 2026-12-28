import «decisions.types»
import «methods.proof»

/-!
Theorems about `Pure.requestOf`, `Pure.verdictOf` and `Pure.runStepOf`, which lsc wrote from decisions.ts,
and about every method of `sdkMethods`, the table docs:build writes from log's own tools.
-/

open Pure

/-! ## What is sent -/

/-- A method that must be confirmed sends nothing until it is. -/
theorem unconfirmed_sends_nothing (row : MethodRow) (given : Array String) (needs : row.confirm = true) :
    requestOf row given false = .unconfirmed row.tool := by
  simp [requestOf, needs]

/-- Whatever is sent goes to the method's own tool. -/
theorem sent_to_its_own_tool {row : MethodRow} {given : Array String} {confirmed : Bool} {tool : String}
    {fields : Array String} (sent : requestOf row given confirmed = .send tool fields) : tool = row.tool := by
  unfold requestOf at sent
  split at sent
  · cases sent
  · split at sent <;> cases sent <;> rfl

/-- The fields sent are the fields given, in order. The one possible addition is `json`, first, for a tool that takes it and a caller who didn't give it. -/
theorem sent_fields_are_the_given_ones {row : MethodRow} {given : Array String} {confirmed : Bool} {tool : String}
    {fields : Array String} (sent : requestOf row given confirmed = .send tool fields) :
    (fields = given ∧ (row.json = false ∨ "json" ∈ given)) ∨
      (fields = #["json"] ++ given ∧ row.json = true ∧ "json" ∉ given) := by
  unfold requestOf at sent
  split at sent
  · cases sent
  · split at sent
    · rename_i adds
      cases sent
      right
      simpa using adds
    · rename_i keeps
      cases sent
      left
      refine ⟨rfl, ?_⟩
      cases hasJson : row.json
      · exact .inl rfl
      · right
        simpa [hasJson] using keeps

/-- The SDK never adds a confirmation the caller didn't give. -/
theorem never_confirms_by_itself {row : MethodRow} {given : Array String} {confirmed : Bool} {tool : String}
    {fields : Array String} (sent : requestOf row given confirmed = .send tool fields)
    (confirms : "confirmLive" ∈ fields) : "confirmLive" ∈ given := by
  rcases sent_fields_are_the_given_ones sent with ⟨same, _⟩ | ⟨added, _⟩
  · exact same ▸ confirms
  · subst added
    simpa using confirms

/-- A method is held back only for a missing confirmation. -/
theorem held_back_only_when_unconfirmed (row : MethodRow) (given : Array String) (confirmed : Bool) :
    requestOf row given confirmed = .unconfirmed row.tool ↔ row.confirm = true ∧ confirmed = false := by
  unfold requestOf
  constructor
  · intro held
    split at held
    · rename_i missing
      simpa using missing
    · split at held <;> cases held
  · rintro ⟨needs, missing⟩
    simp [needs, missing]

/-! ## What an answer means -/

/-- An answer counts as done exactly when it is ok, its exit is 0 and the server didn't mark it as an error. -/
theorem finished_iff (o : Outcome) :
    verdictOf o = .finished ↔ o.ok = true ∧ o.exit = 0 ∧ o.isError = false := by
  unfold verdictOf
  split
  · simp_all
  · split <;> simp_all

/-- An answer counts as still running exactly when it names a run, its exit is -1 and it isn't an error. -/
theorem running_iff (o : Outcome) :
    verdictOf o = .running ↔ o.exit = -1 ∧ o.hasJob = true ∧ o.isError = false := by
  unfold verdictOf
  split
  · rename_i done
    simp [done.2.1]
  · split <;> simp_all

/-- A refusal or failure is always refused: an error mark, or any exit but 0 and -1, or a -1 that names no run. -/
theorem failure_is_refused (o : Outcome)
    (bad : o.isError = true ∨ (o.exit ≠ 0 ∧ o.exit ≠ -1) ∨ (o.exit = -1 ∧ o.hasJob = false) ∨ (o.exit = 0 ∧ o.ok = false)) :
    ∃ code, verdictOf o = .refused code := by
  cases shown : verdictOf o with
  | refused code => exact ⟨code, rfl⟩
  | finished =>
    have done := (finished_iff o).mp shown
    simp_all
  | running =>
    have on := (running_iff o).mp shown
    simp_all

/-- A refusal carries log's own code when there is one, and never an empty one. -/
theorem refused_code {o : Outcome} {code : String} (refused : verdictOf o = .refused code) :
    code ≠ "" ∧ (o.code ≠ "" → code = o.code) := by
  unfold verdictOf at refused
  split at refused
  · cases refused
  · split at refused
    · cases refused
    · cases refused
      split <;> simp_all

/-! ## Following a long run -/

/-- A followed run is reported done only from an answer about that same run, which completed with a result that is itself done. -/
theorem run_finished_iff (id : String) (view : RunView) (o : Outcome) :
    runStepOf id view (verdictOf o) = .finished ↔
      view.id = id ∧ view.status = "completed" ∧ view.hasResult = true ∧ o.ok = true ∧ o.exit = 0 ∧ o.isError = false := by
  rw [← finished_iff]
  unfold runStepOf
  by_cases same : view.id = id <;> by_cases on : view.status = "running" <;> cases has : view.hasResult <;>
    cases verdictOf o <;> by_cases ended : view.status = "completed" <;> simp_all

/-- The SDK goes on waiting exactly while its own run is still running. -/
theorem run_waits_iff (id : String) (view : RunView) (result : Verdict) :
    (∃ line, runStepOf id view result = .wait line) ↔ view.id = id ∧ view.status = "running" := by
  unfold runStepOf
  by_cases same : view.id = id <;> by_cases on : view.status = "running" <;> cases has : view.hasResult <;>
    cases result <;> by_cases ended : view.status = "completed" <;> simp_all

/-- A run reported as refused is that same run, with the code of its own result. -/
theorem run_refused_is_its_own {id : String} {view : RunView} {result : Verdict} {code : String}
    (refused : runStepOf id view result = .refused code) :
    view.id = id ∧ view.hasResult = true ∧ result = .refused code := by
  revert refused
  unfold runStepOf
  by_cases same : view.id = id <;> by_cases on : view.status = "running" <;> cases has : view.hasResult <;>
    cases result <;> by_cases ended : view.status = "completed" <;> simp_all

/-- One answer of the server to a status call: what it says about a run, and that run's result. -/
abbrev StatusAnswer := RunView × Outcome

/-- The loop in `finish`, over the answers it gets: it stops at the first step that isn't a wait. -/
def follow (id : String) : List StatusAnswer → Option RunStep
  | [] => none
  | (view, o) :: rest =>
    match runStepOf id view (verdictOf o) with
    | .wait _ => follow id rest
    | step => some step

/-- However many answers come first, a run is reported done only because one answer said that same run completed and its result was done. -/
theorem follow_finished {id : String} : ∀ {answers : List StatusAnswer}, follow id answers = some .finished →
    ∃ answer ∈ answers, answer.1.id = id ∧ answer.1.status = "completed" ∧ answer.1.hasResult = true ∧
      answer.2.ok = true ∧ answer.2.exit = 0 ∧ answer.2.isError = false
  | [], none_yet => by simp [follow] at none_yet
  | (view, o) :: rest, done => by
    unfold follow at done
    split at done
    · obtain ⟨answer, among, facts⟩ := follow_finished done
      exact ⟨answer, List.mem_cons_of_mem _ among, facts⟩
    · exact ⟨(view, o), List.mem_cons_self, (run_finished_iff id view o).mp (Option.some.inj done)⟩

/-- However many answers come first, a run is reported refused only because one answer about that same run held that refusal. -/
theorem follow_refused {id code : String} : ∀ {answers : List StatusAnswer}, follow id answers = some (.refused code) →
    ∃ answer ∈ answers, answer.1.id = id ∧ answer.1.hasResult = true ∧ verdictOf answer.2 = .refused code
  | [], none_yet => by simp [follow] at none_yet
  | (view, o) :: rest, ended => by
    unfold follow at ended
    split at ended
    · obtain ⟨answer, among, facts⟩ := follow_refused ended
      exact ⟨answer, List.mem_cons_of_mem _ among, facts⟩
    · exact ⟨(view, o), List.mem_cons_self, run_refused_is_its_own (Option.some.inj ended)⟩

/-- Following never ends by saying "still waiting". -/
theorem follow_never_ends_waiting (id : String) : ∀ (answers : List StatusAnswer) (line : Int),
    follow id answers ≠ some (.wait line)
  | [], _ => by simp [follow]
  | (view, o) :: rest, line => by
    unfold follow
    split
    · exact follow_never_ends_waiting id rest line
    · rename_i step notWait
      intro ended
      exact notWait line (Option.some.inj ended)

/-! ## Every method in the table -/

/-- What the client passes to `requestOf` for a method. -/
def SdkMethod.row (m : SdkMethod) : MethodRow := ⟨m.tool, m.json, m.confirm⟩

/-- What holds of every method in the table: its path leads to it alone, an unconfirmed live one sends nothing, and whatever is sent goes to its own tool with the fields given, plus `json` only where the tool takes it and the caller left it out. -/
theorem every_method_does_its_own_action (m : SdkMethod) (listed : m ∈ sdkMethods) (given : Array String) :
    methodAt m.path = some m ∧
    (m.live = true → m.tool ≠ "repl" → requestOf m.row given false = .unconfirmed m.tool) ∧
    (∀ confirmed tool fields, requestOf m.row given confirmed = .send tool fields →
      tool = m.tool ∧ (fields = given ∨ (fields = #["json"] ++ given ∧ m.json = true ∧ "json" ∉ given))) := by
  refine ⟨each_path_leads_to_its_method m listed, ?_, ?_⟩
  · intro live notRepl
    exact unconfirmed_sends_nothing m.row given ((live_methods_must_be_confirmed m listed live).resolve_right notRepl)
  · intro confirmed tool fields sent
    refine ⟨sent_to_its_own_tool sent, ?_⟩
    rcases sent_fields_are_the_given_ones sent with ⟨same, _⟩ | added
    · exact .inl same
    · exact .inr added

/-! ## False versions, each shown false by an example -/

theorem false_that_live_methods_send_unconfirmed :
    ¬ ∀ (row : MethodRow) (given : Array String), ∃ tool fields, requestOf row given false = .send tool fields := by
  intro claim
  obtain ⟨tool, fields, sent⟩ := claim ⟨"twitterPostLive", true, true⟩ #["account"]
  simp [requestOf] at sent

theorem false_that_ok_alone_means_done : ¬ ∀ o : Outcome, o.ok = true → verdictOf o = .finished := by
  intro claim
  have := claim ⟨0, true, true, false, ""⟩ rfl
  simp [verdictOf] at this

theorem false_that_any_run_will_do :
    ¬ ∀ (id : String) (view : RunView), view.status = "completed" → view.hasResult = true →
      runStepOf id view .finished = .finished := by
  intro claim
  have := claim "j1" ⟨"j2", "completed", true, 0⟩ rfl rfl
  simp [runStepOf] at this

theorem false_that_every_live_method_must_be_confirmed :
    ¬ ∀ m ∈ sdkMethods, m.live = true → m.confirm = true := by
  decide +kernel
