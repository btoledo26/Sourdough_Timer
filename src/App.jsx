import { useState, useEffect, useRef } from "react";
import "./App.css";

function Header() {
  return <div className="header">Sourdough Timer</div>;
}

function IncrementFoldsButton({ onClick }) {
  return <button onClick={onClick}>+</button>;
}

function DecrementFoldsButton({ onClick }) {
  return <button onClick={onClick}>-</button>;
}

function Timer({ id }) {
  const storageKey = `sourdough-timer-${id}`;

  // =========================================================
  // RESTORE SAVED STATE
  // =========================================================

  const [timerState] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : null;
    } catch (error) {
      console.error("Failed to load timer:", error);
      return null;
    }
  });

  const savedState = timerState;

  const restoredEndTime = savedState?.endTime ?? null;

  const restoredIsRunning =
    Boolean(savedState?.isRunning) &&
    restoredEndTime !== null &&
    restoredEndTime > Date.now();

  const restoredRemainingMS = restoredIsRunning
    ? restoredEndTime - Date.now()
    : savedState?.isRunning
      ? 0
      : (savedState?.remainingMS ?? 0);

  // Determine whether the timer expired while the page was closed.
  const expiredWhileClosed =
    Boolean(savedState?.isRunning) &&
    restoredEndTime !== null &&
    restoredEndTime <= Date.now();

  const restoredCompletedAt =
    savedState?.completedAt ?? (expiredWhileClosed ? restoredEndTime : null);

  const restoredElapsedIsRunning =
    savedState?.elapsedIsRunning ?? restoredCompletedAt !== null;

  const restoredElapsedStartTime =
    savedState?.elapsedStartTime ??
    (restoredElapsedIsRunning ? restoredCompletedAt : null);

  const restoredElapsedMS =
    restoredElapsedIsRunning && restoredElapsedStartTime !== null
      ? Date.now() - restoredElapsedStartTime
      : (savedState?.elapsedMS ??
        (restoredCompletedAt !== null ? Date.now() - restoredCompletedAt : 0));

  const [hours, setHours] = useState(savedState?.hours ?? "00");
  const [minutes, setMinutes] = useState(savedState?.minutes ?? "00");
  const [seconds, setSeconds] = useState(savedState?.seconds ?? "00");

  const [isRunning, setIsRunning] = useState(restoredIsRunning);
  const [remainingMS, setRemainingMS] = useState(restoredRemainingMS);

  const [completedAt, setCompletedAt] = useState(restoredCompletedAt);

  const [elapsedIsRunning, setElapsedIsRunning] = useState(
    restoredElapsedIsRunning,
  );

  const [elapsedMS, setElapsedMS] = useState(restoredElapsedMS);

  // =========================================================
  // REFS
  // =========================================================

  const initialEndTimeRef = useRef(
    savedState?.initialDuration ?? restoredRemainingMS,
  );

  const endTimeRef = useRef(restoredIsRunning ? restoredEndTime : null);

  const elapsedStartTimeRef = useRef(
    restoredElapsedIsRunning ? restoredElapsedStartTime : null,
  );

  const audioRef = useRef(null);
  const alarmPlayedRef = useRef(Boolean(savedState?.alarmPlayed));
  const audioUnlockedRef = useRef(false);

  // =========================================================
  // AUDIO INITIALIZATION
  // =========================================================

  useEffect(() => {
    const audio = new Audio(`${import.meta.env.BASE_URL}audio/AlarmSound.mp3`);

    audio.preload = "auto";
    audio.volume = 1;

    audioRef.current = audio;

    return () => {
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  // Unlock audio after a real user interaction.
  useEffect(() => {
    const unlockAudio = () => {
      const audio = audioRef.current;

      if (!audio || audioUnlockedRef.current) return;

      audio.muted = true;

      audio
        .play()
        .then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = false;
          audioUnlockedRef.current = true;
        })
        .catch((error) => {
          audio.muted = false;
          console.error("Audio unlock failed:", error);
        });
    };

    document.addEventListener("click", unlockAudio);

    return () => {
      document.removeEventListener("click", unlockAudio);
    };
  }, []);

  function SetUpAlarmSound() {
    const audio = audioRef.current;

    if (!audio) return;

    audio.muted = true;

    audio
      .play()
      .then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
        audioUnlockedRef.current = true;
      })
      .catch((error) => {
        audio.muted = false;
        console.error("Audio initialization failed:", error);
      });
  }

  async function PlayAlarmSound() {
    const audio = audioRef.current;

    if (!audio || alarmPlayedRef.current) return;

    // Mark immediately so multiple interval updates cannot replay it.
    alarmPlayedRef.current = true;

    try {
      audio.pause();
      audio.currentTime = 0;
      audio.muted = false;
      audio.volume = 1;

      await audio.play();
    } catch (error) {
      console.error("Alarm playback failed:", error);
    }
  }

  // =========================================================
  // SAVE STATE
  // =========================================================

  function SaveTimerState(overrides = {}) {
    const stateToSave = {
      hours,
      minutes,
      seconds,
      isRunning,
      remainingMS,
      endTime: isRunning ? endTimeRef.current : null,
      initialDuration: initialEndTimeRef.current,
      completedAt,
      elapsedIsRunning,
      elapsedMS,
      elapsedStartTime: elapsedStartTimeRef.current,
      alarmPlayed: alarmPlayedRef.current,
      ...overrides,
    };

    try {
      localStorage.setItem(storageKey, JSON.stringify(stateToSave));
    } catch (error) {
      console.error("Failed to save timer:", error);
    }
  }

  useEffect(() => {
    SaveTimerState();
  }, [
    hours,
    minutes,
    seconds,
    isRunning,
    completedAt,
    elapsedIsRunning,
    elapsedMS,
  ]);

  // =========================================================
  // COUNTDOWN EFFECT
  // =========================================================

  useEffect(() => {
    if (!isRunning) return;

    const updateTimer = () => {
      if (endTimeRef.current === null) return;

      const remainingTime = Math.max(0, endTimeRef.current - Date.now());

      setRemainingMS(remainingTime);

      if (remainingTime === 0) {
        endTimeRef.current = null;

        const completionTime = Date.now();

        setRemainingMS(0);
        setCompletedAt(completionTime);

        // Start elapsed timer.
        elapsedStartTimeRef.current = completionTime;
        setElapsedMS(0);
        setElapsedIsRunning(true);

        setIsRunning(false);

        // Play the alarm once.
        PlayAlarmSound();
      }
    };

    const intervalId = setInterval(updateTimer, 250);

    updateTimer();

    return () => clearInterval(intervalId);
  }, [isRunning]);

  // =========================================================
  // HANDLE TIMER EXPIRATION WHILE PAGE WAS CLOSED
  // =========================================================

  useEffect(() => {
    if (!expiredWhileClosed || alarmPlayedRef.current) return;

    // The timer expired while the page was closed.
    // PlayAlarmSound will attempt playback, subject to browser policy.
    PlayAlarmSound();

    SaveTimerState({
      isRunning: false,
      remainingMS: 0,
      endTime: null,
      completedAt: restoredEndTime,
      elapsedIsRunning: true,
      elapsedMS: Date.now() - restoredEndTime,
      elapsedStartTime: restoredEndTime,
      alarmPlayed: true,
    });
  }, []);

  // =========================================================
  // ELAPSED TIMER EFFECT
  // =========================================================

  useEffect(() => {
    if (!elapsedIsRunning) return;

    const updateElapsedTime = () => {
      if (elapsedStartTimeRef.current === null) return;

      setElapsedMS(Date.now() - elapsedStartTimeRef.current);
    };

    updateElapsedTime();

    const intervalId = setInterval(updateElapsedTime, 250);

    return () => clearInterval(intervalId);
  }, [elapsedIsRunning]);

  // =========================================================
  // TIMER CONTROLS
  // =========================================================

  function StartTimer() {
    SetUpAlarmSound();

    if (remainingMS > 0) {
      endTimeRef.current = Date.now() + remainingMS;
    } else {
      const durationMS =
        (Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)) * 1000;

      if (durationMS <= 0) return;

      initialEndTimeRef.current = durationMS;

      setRemainingMS(durationMS);

      endTimeRef.current = Date.now() + durationMS;
    }

    alarmPlayedRef.current = false;

    setCompletedAt(null);
    setElapsedMS(0);
    setElapsedIsRunning(false);

    elapsedStartTimeRef.current = null;

    setIsRunning(true);
  }

  function PauseTimer() {
    if (!isRunning) return;

    const remaining = Math.max(0, endTimeRef.current - Date.now());

    setRemainingMS(remaining);

    endTimeRef.current = null;

    setHours(String(Math.floor(remaining / 3600000)).padStart(2, "0"));

    setMinutes(
      String(Math.floor((remaining % 3600000) / 60000)).padStart(2, "0"),
    );

    setSeconds(String(Math.floor((remaining % 60000) / 1000)).padStart(2, "0"));

    setIsRunning(false);
  }

  function PauseElapsedTimer() {
    if (!elapsedIsRunning || elapsedStartTimeRef.current === null) {
      return;
    }

    const elapsed = Date.now() - elapsedStartTimeRef.current;

    setElapsedMS(elapsed);

    elapsedStartTimeRef.current = null;

    setElapsedIsRunning(false);
  }

  function ResumeElapsedTimer() {
    if (elapsedIsRunning) return;

    elapsedStartTimeRef.current = Date.now() - elapsedMS;

    setElapsedIsRunning(true);
  }

  function ToggleTimer() {
    SetUpAlarmSound();

    if (isRunning) {
      PauseTimer();
    } else if (completedAt !== null) {
      if (elapsedIsRunning) {
        PauseElapsedTimer();
      } else {
        ResumeElapsedTimer();
      }
    } else {
      StartTimer();
    }
  }

  function ResetTimer() {
    const duration = initialEndTimeRef.current ?? 0;

    if (duration <= 0) return;

    endTimeRef.current = Date.now() + duration;

    setRemainingMS(duration);
    setIsRunning(true);

    setCompletedAt(null);
    setElapsedMS(0);
    setElapsedIsRunning(false);

    elapsedStartTimeRef.current = null;

    alarmPlayedRef.current = false;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    SaveTimerState({
      remainingMS: duration,
      isRunning: true,
      endTime: endTimeRef.current,
      completedAt: null,
      elapsedMS: 0,
      elapsedIsRunning: false,
      elapsedStartTime: null,
      alarmPlayed: false,
    });
  }

  // =========================================================
  // INPUT HANDLING
  // =========================================================

  function UpdateTimer(newHours, newMinutes, newSeconds) {
    if (isRunning) return;

    const durationMS =
      (Number(newHours) * 3600 + Number(newMinutes) * 60 + Number(newSeconds)) *
      1000;

    setRemainingMS(durationMS);
    initialEndTimeRef.current = durationMS;
  }

  function HandleInputOnChange(e, unit) {
    const value = e.target.value;

    if (!/^\d{0,2}$/.test(value)) return;

    const num = Number(value);

    if (unit !== "hours" && num > 59) return;

    if (unit === "hours") {
      setHours(value);
    } else if (unit === "minutes") {
      setMinutes(value);
    } else if (unit === "seconds") {
      setSeconds(value);
    }

    const newHours = unit === "hours" ? value : hours;
    const newMinutes = unit === "minutes" ? value : minutes;
    const newSeconds = unit === "seconds" ? value : seconds;

    UpdateTimer(newHours, newMinutes, newSeconds);
  }

  function HandleInputOnBlur(unit) {
    if (unit === "hours") {
      const formatted = String(hours || "0").padStart(2, "0");
      setHours(formatted);
      UpdateTimer(formatted, minutes, seconds);
    } else if (unit === "minutes") {
      const formatted = String(minutes || "0").padStart(2, "0");
      setMinutes(formatted);
      UpdateTimer(hours, formatted, seconds);
    } else if (unit === "seconds") {
      const formatted = String(seconds || "0").padStart(2, "0");
      setSeconds(formatted);
      UpdateTimer(hours, minutes, formatted);
    }
  }

  // =========================================================
  // TIMER DISPLAY
  // =========================================================

  return (
    <article className="timerbody">
      {isRunning ? (
        <div id="timer-display" className="timer-fields">
          <span className="time-strings">
            {String(Math.floor(remainingMS / 3600000)).padStart(2, "0")}
          </span>

          <span className="timer-colon">:</span>

          <span className="time-strings">
            {String(Math.floor((remainingMS % 3600000) / 60000)).padStart(
              2,
              "0",
            )}
          </span>

          <span className="timer-colon">:</span>

          <span className="time-strings">
            {String(Math.floor((remainingMS % 60000) / 1000)).padStart(2, "0")}
          </span>
        </div>
      ) : completedAt !== null ? (
        <div id="elapsed-display" className="timer-fields">
          <span id="plusSign" className="time-strings">
            +
          </span>

          <span className="time-strings">
            {String(Math.floor(elapsedMS / 3600000)).padStart(2, "0")}
          </span>

          <span className="timer-colon">:</span>

          <span className="time-strings">
            {String(Math.floor((elapsedMS % 3600000) / 60000)).padStart(2, "0")}
          </span>

          <span className="timer-colon">:</span>

          <span className="time-strings">
            {String(Math.floor((elapsedMS % 60000) / 1000)).padStart(2, "0")}
          </span>
        </div>
      ) : (
        <div id="time-inputs" className="timer-fields">
          <input
            type="text"
            maxLength={2}
            value={hours}
            onChange={(e) => HandleInputOnChange(e, "hours")}
            onBlur={() => HandleInputOnBlur("hours")}
          />

          <span className="timer-colon">:</span>

          <input
            type="text"
            maxLength={2}
            value={minutes}
            onChange={(e) => HandleInputOnChange(e, "minutes")}
            onBlur={() => HandleInputOnBlur("minutes")}
          />

          <span className="timer-colon">:</span>

          <input
            type="text"
            maxLength={2}
            value={seconds}
            onChange={(e) => HandleInputOnChange(e, "seconds")}
            onBlur={() => HandleInputOnBlur("seconds")}
          />
        </div>
      )}

      <button
        className={
          isRunning || elapsedIsRunning ? "pause-button" : "play-button"
        }
        onClick={ToggleTimer}
      >
        {isRunning || elapsedIsRunning ? "| |" : "▶"}
      </button>

      <button className="reset-button" onClick={ResetTimer}>
        ↺
      </button>
    </article>
  );
}

function DeleteTimerButton({ id, onDelete }) {
  return (
    <>
      <button className="delete-timer-button" onClick={() => onDelete(id)}>
        &times;
      </button>
    </>
  );
}

function TimerCard({ id, onDelete }) {
  const [isEditing, setIsEditing] = useState(false);

  // Each card has its own saved name and fold count.
  const storageKey = `sourdough-card-${id}`;

  const [cardState, setCardState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));

      return {
        name: saved?.name ?? "",
        foldCount: saved?.foldCount ?? 0,
      };
    } catch (error) {
      console.error("Failed to load timer card:", error);

      return {
        name: "",
        foldCount: 0,
      };
    }
  });

  const { name, foldCount } = cardState;

  // Save this card's name and fold count.
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cardState));
    } catch (error) {
      console.error("Failed to save timer card:", error);
    }
  }, [cardState, storageKey]);

  const increment = () => {
    setCardState((prev) => ({
      ...prev,
      foldCount: prev.foldCount + 1,
    }));
  };

  const decrement = () => {
    setCardState((prev) => ({
      ...prev,
      foldCount: Math.max(0, prev.foldCount - 1),
    }));
  };

  const updateName = (e) => {
    setCardState((prev) => ({
      ...prev,
      name: e.target.value,
    }));
  };

  const toggleEditing = () => {
    setIsEditing((prev) => !prev);
  };

  return (
    <article className="timercard">
      <div className="edit-timer-div">
        <button
          className={`edit-timer-button ${isEditing ? "editing" : ""}`}
          onClick={toggleEditing}
        >
          ✐
        </button>
      </div>

      <div className="timer-content">
        <div className="timerheader">
          <div className={isEditing ? "delete-visible" : "delete-hidden"}>
            <DeleteTimerButton id={id} onDelete={onDelete} />
          </div>

          <input
            type="text"
            placeholder="Timer Name"
            value={name}
            onChange={updateName}
            disabled={!isEditing}
          />

          <div className="stretchCounter">
            Stretch & Folds: <span className="fold-count">{foldCount}</span>
            <DecrementFoldsButton onClick={decrement} />
            <IncrementFoldsButton onClick={increment} />
          </div>
        </div>

        {/* Pass this card's UUID to its timer */}
        <Timer id={id} />
      </div>
    </article>
  );
}

function TimerList({ timerList, onDelete }) {
  return (
    timerList.length > 0 && (
      <div className="timerlist">
        {timerList.map((id) => (
          <TimerCard key={id} id={id} onDelete={onDelete} />
        ))}
      </div>
    )
  );
}

function AddTimerButton({ onClick }) {
  return (
    <button className="addtimerbutton" onClick={onClick}>
      +
    </button>
  );
}

function MainContainer() {
  const [timerList, setTimerList] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("sourdough-timer-list") || "[]",
      );

      if (!Array.isArray(saved)) return [];

      return [
        ...new Set(
          saved.filter((id) => typeof id === "string" && id.length > 0),
        ),
      ];
    } catch (error) {
      console.error("Failed to load timer list:", error);
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("sourdough-timer-list", JSON.stringify(timerList));
  }, [timerList]);

  const appendTimer = () => {
    const newId = crypto.randomUUID();

    setTimerList((prevTimers) => {
      if (prevTimers.includes(newId)) {
        return prevTimers;
      }

      return [...prevTimers, newId];
    });
  };

  const deleteTimer = (id) => {
    setTimerList((prevTimers) =>
      prevTimers.filter((timerId) => timerId !== id),
    );

    localStorage.removeItem(`sourdough-timer-${id}`);
    localStorage.removeItem(`sourdough-card-${id}`);
  };

  return (
    <div className="maincontainer">
      <AddTimerButton onClick={appendTimer} />

      <TimerList timerList={timerList} onDelete={deleteTimer} />
    </div>
  );
}

function App() {
  return (
    <>
      <Header />
      <MainContainer />
    </>
  );
}

export default App;
