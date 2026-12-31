import { useEffect, useState } from "react";
import { getStudentCalendarEvents } from "../../services/jobService";
import { getStudentInternshipPosters } from "../../services/internshipPosterService";

const iconPaths = {
  chart: <><rect x="3" y="12" width="4" height="9" rx="1" /><rect x="10" y="8" width="4" height="13" rx="1" /><rect x="17" y="3" width="4" height="18" rx="1" /></>,
  briefcase: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" /></>,
  game: <><path d="M6 9h12a4 4 0 0 1 3.8 5l-1 3a2 2 0 0 1-3.2 1L14 15h-4l-3.6 3a2 2 0 0 1-3.2-1l-1-3A4 4 0 0 1 6 9Z" /><path d="M7 11v4m-2-2h4m7-1h.01M18 14h.01" /></>,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" /></>,
  bolt: <path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z" />,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h6" /></>,
  chat: <><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 21l1.9-5.1A8.5 8.5 0 1 1 21 11.5Z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  cap: <><path d="m2 10 10-5 10 5-10 5-10-5Z" /><path d="M6 12v5c3.5 3 8.5 3 12 0v-5M22 10v6" /></>,
};

function Icon({ name, size = 22 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name]}
    </svg>
  );
}

function Dashboard({ student, onNavigate }) {
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState("");
  const [internshipPosters, setInternshipPosters] = useState([]);
  const [postersLoading, setPostersLoading] = useState(true);
  const [postersError, setPostersError] = useState("");
  const [posterIndex, setPosterIndex] = useState(0);

  useEffect(() => {
    let active = true;
    getStudentCalendarEvents(student.student_id)
      .then((events) => {
        if (active) setCalendarEvents(events);
      })
      .catch((error) => {
        if (active) setCalendarError(error.message);
      })
      .finally(() => {
        if (active) setCalendarLoading(false);
      });

    return () => {
      active = false;
    };
  }, [student.student_id]);

  useEffect(() => {
    let active = true;
    getStudentInternshipPosters()
      .then((posters) => {
        if (active) {
          setInternshipPosters(posters);
          setPosterIndex(0);
        }
      })
      .catch((error) => {
        if (active) setPostersError(error.message);
      })
      .finally(() => {
        if (active) setPostersLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (internshipPosters.length === 0) {
      setPosterIndex(0);
      return;
    }
    setPosterIndex((current) => Math.min(current, internshipPosters.length - 1));
  }, [internshipPosters.length]);

  const showPreviousPoster = () => {
    setPosterIndex((current) => (
      internshipPosters.length === 0 ? 0 : (current - 1 + internshipPosters.length) % internshipPosters.length
    ));
  };

  const showNextPoster = () => {
    setPosterIndex((current) => (
      internshipPosters.length === 0 ? 0 : (current + 1) % internshipPosters.length
    ));
  };

  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const monthLabel = today.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarCells = Array.from(
    { length: firstWeekday + daysInMonth },
    (_, index) => index < firstWeekday ? null : index - firstWeekday + 1,
  );
  const eventsByDay = calendarEvents.reduce((events, event) => {
    const eventDate = new Date(event.date);
    if (eventDate.getFullYear() === year && eventDate.getMonth() === month) {
      const day = eventDate.getDate();
      events[day] = [...(events[day] || []), event];
    }
    return events;
  }, {});

  const quickActions = [
    { icon: "file", title: "Upload Resume", description: "Update your latest resume", page: "resume", tone: "blue" },
    { icon: "briefcase", title: "Explore Jobs", description: "Find opportunities matching you", page: "jobs", tone: "green" },
    { icon: "chat", title: "Ask AI Advisor", description: "Get career guidance", page: "advisor", tone: "orange" },
  ];

  return (
    <main className="student-overview">
      <section className="overview-welcome" aria-labelledby="overview-title">
        <div>
          <p className="overview-eyebrow">Student dashboard · {monthLabel}</p>
          <h1 id="overview-title">Welcome back, {student.fullname.split(" ")[0]}!</h1>
          <p className="overview-welcome-subtitle">Your next career milestone starts here.</p>
        </div>
        <div className="overview-profile-status">
          <span className="overview-profile-badge"><span /> Profile active</span>
          <span className="overview-updated">Your career workspace</span>
        </div>
        <div className="overview-cap" aria-hidden="true"><Icon name="cap" size={62} /></div>
      </section>

      <section className="overview-summary-grid" aria-label="Career overview">
        <article className="overview-readiness-card">
          <div className="overview-card-heading">
            <h2><Icon name="chart" /> Your Career Readiness</h2>
            <span className="overview-getting-started">Getting Started</span>
          </div>
          <div className="overview-readiness-content">
            <div className="overview-readiness-ring" role="img" aria-label="Career readiness: 0 percent">
              <span>0%</span>
            </div>
            <div className="overview-readiness-copy">
              <h3>Build your career profile</h3>
              <p>Complete your resume, skills assessment and career simulation to improve your readiness.</p>
              <button type="button" onClick={() => onNavigate("resume")}>
                0 of 3 assessment areas completed <Icon name="arrow" size={19} />
              </button>
            </div>
          </div>
        </article>

        <article className="overview-stat-card">
          <span className="overview-stat-icon blue"><Icon name="briefcase" size={25} /></span>
          <strong>0</strong>
          <span>Applications</span>
        </article>
        <article className="overview-stat-card">
          <span className="overview-stat-icon green"><Icon name="game" size={25} /></span>
          <strong>0</strong>
          <span>Simulations</span>
        </article>
        <article className="overview-stat-card">
          <span className="overview-stat-icon blue"><Icon name="star" size={25} /></span>
          <strong>0</strong>
          <span>Saved Jobs</span>
        </article>
      </section>

      <section className="overview-panel overview-internship-posters" aria-labelledby="internship-posters-title">
        <div className="overview-panel-heading">
          <div>
            <h2 id="internship-posters-title">Internship announcements</h2>
            <p>Posters shared by your faculty</p>
          </div>
        </div>
        {postersLoading && <p className="overview-poster-message" role="status">Loading internship announcements…</p>}
        {postersError && <p className="overview-poster-message error" role="alert">Could not load internship announcements: {postersError}</p>}
        {!postersLoading && !postersError && internshipPosters.length === 0 && (
          <p className="overview-poster-message">No internship posters have been posted yet.</p>
        )}
        {internshipPosters.length > 0 && (
          <div className="overview-internship-poster-carousel">
            <button
              type="button"
              className="overview-internship-poster-arrow overview-internship-poster-arrow--previous"
              onClick={showPreviousPoster}
              aria-label="Previous internship poster"
            >
              ‹
            </button>
            <article className="overview-internship-poster-grid" key={internshipPosters[posterIndex].poster_id}>
              <img
                src={internshipPosters[posterIndex].image_url}
                alt={`Internship announcement poster, posted ${new Date(internshipPosters[posterIndex].created_at).toLocaleDateString()}`}
              />
              <small>
                Posted {new Date(internshipPosters[posterIndex].created_at).toLocaleDateString()}
                {" · "}
                {posterIndex + 1} of {internshipPosters.length}
              </small>
            </article>
            <button
              type="button"
              className="overview-internship-poster-arrow overview-internship-poster-arrow--next"
              onClick={showNextPoster}
              aria-label="Next internship poster"
            >
              ›
            </button>
          </div>
        )}
      </section>

      <section className="overview-content-grid">
        <article className="overview-panel overview-calendar">
          <div className="overview-panel-heading">
            <div>
              <h2><Icon name="calendar" /> Career Calendar</h2>
              <p>{monthLabel} <span>·</span> Opportunities and application activity</p>
            </div>
          </div>
          <div className="overview-calendar-grid">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <span className="overview-weekday" key={day}>{day}</span>
            ))}
            {calendarCells.map((day, index) => {
              const dayEvents = day ? eventsByDay[day] || [] : [];
              const isToday = day === today.getDate();
              return (
                <div
                  key={`${day || "empty"}-${index}`}
                  className={`overview-calendar-day${isToday ? " is-today" : ""}`}
                >
                  {day && <span>{day}</span>}
                  {dayEvents.slice(0, 1).map((event) => (
                    <span
                      key={event.id}
                      className={`overview-event ${event.type === "application" ? "application" : "opportunity"}`}
                      title={event.title}
                    >
                      {event.type === "application"
                        ? "Application"
                        : event.type === "interview"
                          ? "Interview"
                          : event.type === "offer"
                            ? "Offer"
                            : "New job"}
                    </span>
                  ))}
                  {dayEvents.length > 1 && <span className="overview-event opportunity" title={dayEvents.map((event) => event.title).join("\n")}>+{dayEvents.length - 1} more</span>}
                </div>
              );
            })}
          </div>
          {calendarLoading && <p className="overview-calendar-message">Loading calendar activity...</p>}
          {calendarError && <p className="overview-calendar-message error" role="alert">Could not load calendar activity: {calendarError}</p>}
          {!calendarLoading && !calendarError && calendarEvents.length === 0 && (
            <p className="overview-calendar-message">No activity scheduled yet. New opportunities and your applications will appear here.</p>
          )}
        </article>

        <aside className="overview-panel overview-quick-access">
          <h2><Icon name="bolt" /> Quick Access</h2>
          <div className="overview-quick-actions">
            {quickActions.map((action) => (
              <button
                type="button"
                className="overview-quick-action"
                key={action.title}
                onClick={() => onNavigate(action.page)}
              >
                <span className={`overview-quick-icon ${action.tone}`}><Icon name={action.icon} size={26} /></span>
                <span className="overview-quick-copy">
                  <strong>{action.title}</strong>
                  <span>{action.description}</span>
                </span>
                <span className="overview-quick-arrow" aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        </aside>
      </section>
    </main>
  );
}

export default Dashboard;
