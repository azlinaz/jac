import { useEffect, useState } from "react";
import { getPublishedTasks, startAttempt, submitAnswer, finishAttempt } from "../../services/simulationService";
import "./CareerSimulation.css";

function Icon({ name, size = 16 }) {
  const sharedProps = {
    className: "simulation-icon",
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    focusable: false,
  };

  if (name === "gamepad") {
    return <svg {...sharedProps}><path d="M6.5 9h11a4.5 4.5 0 0 1 4.4 5.4l-.7 3.1a2 2 0 0 1-3.3 1l-2.2-1.9H8.3l-2.2 1.9a2 2 0 0 1-3.3-1l-.7-3.1A4.5 4.5 0 0 1 6.5 9Z" /><path d="M7 12v4M5 14h4M16.5 13h.01M19 15h.01" /></svg>;
  }
  if (name === "briefcase") {
    return <svg {...sharedProps}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 12h18M10 12v2h4v-2" /></svg>;
  }
  if (name === "check") {
    return <svg {...sharedProps}><path d="m5 12 4 4L19 6" /></svg>;
  }
  if (name === "code") {
    return <svg {...sharedProps}><path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14" /></svg>;
  }
  if (name === "database") {
    return <svg {...sharedProps}><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></svg>;
  }
  if (name === "server") {
    return <svg {...sharedProps}><rect x="4" y="4" width="16" height="7" rx="2" /><rect x="4" y="13" width="16" height="7" rx="2" /><path d="M8 7.5h.01M8 16.5h.01M12 7.5h4M12 16.5h4" /></svg>;
  }
  if (name === "clock") {
    return <svg {...sharedProps}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
  }
  if (name === "play") {
    return <svg {...sharedProps}><path d="m8 5 12 7-12 7V5Z" fill="currentColor" stroke="none" /></svg>;
  }
  if (name === "level") {
    return <svg {...sharedProps}><path d="M4 19v-5M10 19V9M16 19V5M22 19H2" /></svg>;
  }
  return null;
}

function taskIcon(task) {
  const taskName = `${task.task_title || ""} ${task.task_scenario || ""}`.toLowerCase();
  if (taskName.includes("database") || taskName.includes("sql")) return "database";
  if (taskName.includes("api") || taskName.includes("server")) return "server";
  return "code";
}

function CareerSimulation({ student, jobId, onStartSimulation }) {
  const [phase, setPhase] = useState(jobId ? "intro" : "browse");
  const [attemptId, setAttemptId] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(Boolean(jobId));
  const [error, setError] = useState("");
  const [availableTasks, setAvailableTasks] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(!jobId);
  const [companyFilter, setCompanyFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  useEffect(() => {
    if (jobId) return undefined;
    let active = true;

    getPublishedTasks()
      .then((data) => {
        if (active) setAvailableTasks(Array.isArray(data) ? data : []);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load simulation tasks.");
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });

    return () => {
      active = false;
    };
  }, [jobId]);

  const handleStart = async () => {
    setError("");
    setLoading(true);
    try {
      const data = await startAttempt(student.student_id, jobId);
      if (!Array.isArray(data.tasks) || data.tasks.length === 0) {
        throw new Error("No simulation tasks are available for this job yet.");
      }
      setAttemptId(data.attempt_id);
      setTasks(data.tasks);
      setCurrentIndex(0);
      setPhase("running");
    } catch (startError) {
      setError(startError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!jobId) return undefined;
    let active = true;

    const beginAttempt = async () => {
      try {
        const data = await startAttempt(student.student_id, jobId);
        if (!Array.isArray(data.tasks) || data.tasks.length === 0) {
          throw new Error("No simulation tasks are available for this job yet.");
        }
        if (!active) return;
        setAttemptId(data.attempt_id);
        setTasks(data.tasks);
        setCurrentIndex(0);
        setPhase("running");
      } catch (startError) {
        if (active) setError(startError.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    beginAttempt();
    return () => {
      active = false;
    };
  }, [jobId, student.student_id]);

  const handleSubmit = async () => {
    if (!answer.trim()) return;
    setError("");
    setLoading(true);
    try {
      const response = await submitAnswer(attemptId, tasks[currentIndex].task_id, answer);
      setFeedback(response);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = async () => {
    setAnswer("");
    setFeedback(null);

    if (currentIndex < tasks.length - 1) {
      setCurrentIndex(currentIndex + 1);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const finalResult = await finishAttempt(attemptId);
      setResult(finalResult);
      setPhase("finished");
    } catch (finishError) {
      setError(finishError.message);
    } finally {
      setLoading(false);
    }
  };

  if (phase === "browse" && !jobId) {
    const companies = [...new Set(availableTasks.map((task) => task.company_name?.trim()).filter(Boolean))].sort();
    const roles = [...new Set(availableTasks.map((task) => task.job_title?.trim()).filter(Boolean))].sort();
    const filteredTasks = availableTasks.filter((task) => (
      (!companyFilter || task.company_name?.trim() === companyFilter)
      && (!roleFilter || task.job_title?.trim() === roleFilter)
    ));

    return (
      <main className="simulation-page">
        <div className="simulation-page__inner">
          <section className="simulation-hero" aria-labelledby="simulation-title">
            <div className="simulation-hero__copy">
              <span className="simulation-hero__eyebrow"><Icon name="gamepad" size={15} /> Career Simulation</span>
              <h1 className="simulation-hero__title" id="simulation-title">Career Simulation</h1>
              <p className="simulation-hero__subtitle">Explore published job simulations and practise any role for experience.</p>
            </div>
            <div className="simulation-hero__art" aria-hidden="true">
              <div className="simulation-hero__laptop"><Icon name="briefcase" size={34} /></div>
              <div className="simulation-hero__benefits">
                <span><Icon name="check" size={11} /> Gain hands-on experience</span>
                <span><Icon name="check" size={11} /> Improve your skills</span>
                <span><Icon name="check" size={11} /> Boost your career readiness</span>
              </div>
            </div>
          </section>

          {!catalogLoading && !error && availableTasks.length > 0 && (
            <div className="simulation-filters">
              <label className="simulation-filter">
                <span>Company</span>
                <select value={companyFilter} onChange={(event) => setCompanyFilter(event.target.value)}>
                  <option value="">All Companies</option>
                  {companies.map((company) => <option value={company} key={company}>{company}</option>)}
                </select>
              </label>
              <label className="simulation-filter">
                <span>Job Role</span>
                <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
                  <option value="">All Job Roles</option>
                  {roles.map((role) => <option value={role} key={role}>{role}</option>)}
                </select>
              </label>
              <button
                type="button"
                className="simulation-filter__reset"
                onClick={() => { setCompanyFilter(""); setRoleFilter(""); }}
                disabled={!companyFilter && !roleFilter}
              >
                Reset filters
              </button>
              <span className="simulation-filter__count" aria-live="polite">
                {filteredTasks.length} simulation{filteredTasks.length === 1 ? "" : "s"}
              </span>
            </div>
          )}

          {catalogLoading && <p className="simulation-message" role="status">Loading available simulations...</p>}
          {!catalogLoading && error && <p className="simulation-message simulation-message--error" role="alert">{error}</p>}
          {!catalogLoading && !error && availableTasks.length === 0 && (
            <p className="simulation-message">No published simulation tasks are available yet.</p>
          )}

          {!catalogLoading && !error && availableTasks.length > 0 && (
            <div className="simulation-catalog">
              {filteredTasks.map((task) => (
                <article className="simulation-task" key={task.task_id}>
                  <div className="simulation-task__art"><Icon name={taskIcon(task)} size={34} /></div>
                  <div className="simulation-task__content">
                    <p className="simulation-task__objective">{task.question_type || "Objective"}</p>
                    <h2 className="simulation-task__title">{task.task_title}</h2>
                    <p className="simulation-task__company">
                      <strong>{task.job_title || "Career Simulation"}</strong>
                      <span aria-hidden="true">·</span>
                      Company: {task.company_name?.trim() || "Company not listed"}
                    </p>
                    <p className="simulation-task__description">
                      {task.task_scenario || task.instructions || "Practise a realistic workplace scenario."}
                    </p>
                  </div>
                  <div className="simulation-task__action">
                    <span className="simulation-task__time">
                      <Icon name="clock" size={13} /> {task.time_limit_minutes || 10} min
                    </span>
                    <button
                      type="button"
                      className="simulation-button"
                      onClick={() => onStartSimulation(Number(task.job_id))}
                    >
                      <Icon name="play" size={11} /> Start Simulation
                    </button>
                  </div>
                </article>
              ))}
              {filteredTasks.length === 0 && (
                <p className="simulation-message">No simulations match these filters.</p>
              )}
            </div>
          )}
        </div>
      </main>
    );
  }

  if (phase === "intro" || (jobId && phase === "browse")) {
    return (
      <main className="simulation-page">
        <div className="simulation-page__inner">
          <section className="simulation-hero" aria-labelledby="simulation-title">
            <div className="simulation-hero__copy">
              <span className="simulation-hero__eyebrow"><Icon name="gamepad" size={15} /> Career Simulation</span>
              <h1 className="simulation-hero__title" id="simulation-title">Job Simulation</h1>
              <p className="simulation-hero__subtitle">Get ready to practise the skills required for your selected role.</p>
            </div>
            <div className="simulation-hero__art" aria-hidden="true">
              <div className="simulation-hero__laptop"><Icon name="briefcase" size={34} /></div>
              <div className="simulation-hero__benefits">
                <span><Icon name="check" size={11} /> Gain hands-on experience</span>
                <span><Icon name="check" size={11} /> Improve your skills</span>
                <span><Icon name="check" size={11} /> Boost your career readiness</span>
              </div>
            </div>
          </section>
          <div className={`simulation-message${error ? " simulation-message--error" : ""}`} role={error ? "alert" : "status"}>
            {error
              ? error.includes("No simulation tasks")
                ? "This company hasn't published a simulation for this role yet. Check back later, or explore other jobs."
                : error
              : "Preparing job-specific tasks..."}
            {error && (
              <div className="simulation-message__retry">
                <button type="button" className="simulation-button" onClick={handleStart} disabled={loading}>
                  <Icon name="play" size={11} /> {loading ? "Loading..." : "Try again"}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    );
  }

  if (phase === "running") {
    const task = tasks[currentIndex];
    if (!task) {
      return (
        <main className="simulation-page">
          <div className="simulation-page__inner">
            <p className="simulation-message simulation-message--error" role="alert">No simulation question is available.</p>
          </div>
        </main>
      );
    }

    const scoreClass = feedback?.task_score >= 70
      ? ""
      : feedback?.task_score >= 40
        ? " simulation-session__feedback--mid"
        : " simulation-session__feedback--low";

    return (
      <main className="simulation-page">
        <div className="simulation-page__inner">
          <section className="simulation-session" aria-labelledby="simulation-task-title">
            <div className="simulation-session__top">
              <span>Question {currentIndex + 1} of {tasks.length}</span>
              <span>{task.question_type}</span>
            </div>
            <div className="simulation-session__progress" aria-label={`Question ${currentIndex + 1} of ${tasks.length}`}>
              <span style={{ width: `${((currentIndex + 1) / tasks.length) * 100}%` }} />
            </div>
            <h1 className="simulation-session__title" id="simulation-task-title">{task.task_title}</h1>
            {task.task_scenario && <p className="simulation-session__scenario">{task.task_scenario}</p>}
            <p className="simulation-session__instructions">{task.instructions}</p>
            <label htmlFor="simulation-answer" className="simulation-session__instructions">Your response</label>
            <textarea
              id="simulation-answer"
              className="simulation-session__answer"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Type your answer here..."
              disabled={Boolean(feedback)}
            />
            {feedback ? (
              <>
                <div className={`simulation-session__feedback${scoreClass}`}>
                  <strong>Score: {feedback.task_score}/100 — </strong>{feedback.ai_feedback}
                </div>
                <div className="simulation-session__footer">
                  {error && <span className="simulation-session__error" role="alert">{error}</span>}
                  <button type="button" className="simulation-button" onClick={handleNext} disabled={loading}>
                    {currentIndex < tasks.length - 1 ? "Next question →" : loading ? "Finishing..." : "Finish assessment →"}
                  </button>
                </div>
              </>
            ) : (
              <div className="simulation-session__footer">
                {error && <span className="simulation-session__error" role="alert">{error}</span>}
                <button
                  type="button"
                  className="simulation-button"
                  onClick={handleSubmit}
                  disabled={loading || !answer.trim()}
                >
                  {loading ? "Checking..." : "Submit answer"}
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="simulation-page">
      <div className="simulation-page__inner">
        <section className="simulation-result" aria-labelledby="simulation-result-title">
          <h1 className="simulation-result__score" id="simulation-result-title">{result?.simulation_score ?? 0}</h1>
          <p className="simulation-result__label">Overall simulation score</p>
          <h2 className="simulation-result__heading">Mission-by-mission feedback</h2>
          {(result?.submissions || []).map((submission, index) => (
            <div className="simulation-result__row" key={index}>
              <span className="simulation-result__task-score">{submission.task_score}/100</span>
              <span>{submission.ai_feedback}</span>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}

export default CareerSimulation;
