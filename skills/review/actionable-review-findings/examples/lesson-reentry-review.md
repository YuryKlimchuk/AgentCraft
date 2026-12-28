# English Tutor: repeat Start (hypothetical code review)

These original Java excerpts, snapshots and record references are illustrative. No
application was inspected or run. Assume the Student module uses Java 21 and Mockito,
`findActive` returns an `Optional<Lesson>` selected by learner, lesson and active status,
and `save` is the repository's only write. D-01 requires returning any active lesson
without writing, including before its first answer. A lookup error must propagate without
a save. The Developer explains that the test edit documents repository calls on error.

## Candidate diff (before −, after +)

```diff
--- a/student/application/StartLesson.java
+++ b/student/application/StartLesson.java
@@ -31,3 +31,8 @@ LessonView handle(LearnerId learnerId, LessonId lessonId) {
     access.check(learnerId, lessonId);
+    Optional<Lesson> active = lessons.findActive(learnerId, lessonId)
+            .filter(lesson -> !lesson.answers().isEmpty());
+    if (active.isPresent()) {
+        return LessonView.from(active.get());
+    }
     Lesson created = Lesson.start(learnerId, lessonId);
     return LessonView.from(lessons.save(created));
--- a/student/application/StartLessonTest.java
+++ b/student/application/StartLessonTest.java
@@ -56,3 +56,5 @@ void lookupFailureDoesNotSave() {
     assertThrows(LookupError.class, () -> start.handle(learnerId, lessonId));
+    verify(lessons).findActive(learnerId, lessonId);
     verify(lessons, never()).save(any());
+    verifyNoMoreInteractions(lessons);
 }
```

## Example final message

### Verdict

`REQUEST CHANGES` — the use case adds a second definition of active progress that
routes an unanswered active lesson to the write path.

### Scope and design

Student snapshot `review-base` → `review-candidate`, D-01. The early return keeps the
first-Start path visible in `StartLesson.handle` (R-01, lines 34–38). But the new filter
splits responsibility for active status between the repository and the use case (R-02).
The changed error-path test documents the lookup and write boundary. No unrelated edits.

### Findings

- **Active status is redefined by answer count** — `student/application/StartLesson.java:33`,
  `handle`. The repository has already selected active progress. With an active lesson
  at exercise 1 and no answers, `filter` turns that result into absence. Lines 37–38
  then request creation and a save. This couples the use case to answer storage and
  contradicts D-01's no-write rule. **severity:** major; **category:** domain ownership;
  **blocking:** true; **userDecisionRequired:** false; **recommendation:** rely on the
  existing active lookup as the single decision; only an empty lookup should reach
  creation. **resolution:** open.
- **The failure test freezes unrelated reads** — `student/application/StartLessonTest.java:59`,
  `lookupFailureDoesNotSave`. The final check rejects any unverified interaction, even
  an additional read before the lookup that leaves error propagation and writes unchanged.
  The test already names the forbidden write at line 58. **severity:** minor;
  **category:** test maintainability; **blocking:** false; **userDecisionRequired:** false;
  **recommendation:** keep the explicit error and no-save expectations without imposing
  a complete interaction list. **resolution:** open.

### Verification observed

Developer report, `review-candidate`, policy `student-policy-v1`, diff base `review-base`:
records `build/7`, `tests/7`, `style/7` and `size/7` show `PASSED` for `QG-BUILD`,
`QG-TESTS`, `QG-STYLE` and `QG-DIFF-SIZE`. `test-edits/7` shows advisory
`QG-EXISTING-TEST-CHANGES` `FAILED` with `WARN` for the explained test edit. Its path
match is not the reason for either finding. No waivers. Static review only.

### Notes for testing

The new save path can return the same exercise number as a resume. This review identifies
a save request in code, not an observed duplicate row or a QA result.
