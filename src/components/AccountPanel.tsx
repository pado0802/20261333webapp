import { useState, type ChangeEvent } from "react";

type AccountPanelProps = {
  backup: unknown;
  onRestore: (backup: unknown) => string | null;
};

export function AccountPanel({ backup, onRestore }: AccountPanelProps) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function exportBackup() {
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `delog-backup-${new Date().toLocaleDateString("sv-SE")}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setError("");
    setMessage("백업 파일을 저장했습니다.");
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    try {
      const contents: unknown = JSON.parse(await file.text());
      const restoreError = onRestore(contents);
      if (restoreError) {
        setError(restoreError);
        setMessage("");
      } else {
        setError("");
        setMessage("백업 데이터를 불러왔습니다.");
      }
    } catch (importError) {
      console.error("Could not import the DE : LOG backup.", importError);
      setError("백업 파일을 읽지 못했습니다. JSON 파일인지 확인해 주세요.");
      setMessage("");
    } finally {
      input.value = "";
    }
  }

  return (
    <div className="drawer-pane active">
      <div className="ux-card">
        <div className="ux-card-head">
          <span className="ux-card-title">계정 상태</span>
          <span className="ux-card-badge">브라우저 내 데이터</span>
        </div>
        <p style={{ fontSize: 13, color: "#5d6475", lineHeight: 1.45 }}>
          현재 앱은 서버 계정 동기화를 사용하지 않습니다. 기기를 옮기거나 데이터를 보관하려면 JSON 백업을 저장해 주세요.
        </p>
      </div>

      <div className="ux-card">
        <div className="ux-card-head">
          <span className="ux-card-title">JSON 데이터 백업 및 복원</span>
        </div>
        <div className="seg-group-2">
          <button type="button" className="ux-action-btn" onClick={exportBackup}>
            백업 파일 저장 (.json)
          </button>
          <label className="ux-action-btn" style={{ textAlign: "center" }}>
            백업 불러오기
            <input
              type="file"
              accept=".json,application/json"
              onChange={importBackup}
              style={{ display: "none" }}
            />
          </label>
        </div>
        {message && <p role="status" className="panel-sub-desc">{message}</p>}
        {error && <p role="alert" className="panel-sub-desc">{error}</p>}
      </div>
    </div>
  );
}
