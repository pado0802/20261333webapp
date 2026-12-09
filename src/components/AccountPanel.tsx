import { useState, type ChangeEvent } from "react";

type AccountPanelProps = {
  backup: unknown;
  onRestore: (backup: unknown) => string | null;
  storageStatus: "loading" | "saving" | "saved" | "error";
  storageError: string;
};

export function AccountPanel({
  backup,
  onRestore,
  storageStatus,
  storageError,
}: AccountPanelProps) {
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
          <span className="ux-card-title">이 브라우저에 자동 저장</span>
          <span className="ux-card-badge">
            {storageStatus === "loading"
              ? "불러오는 중"
              : storageStatus === "saving"
                ? "저장 중"
                : storageStatus === "error"
                  ? "저장 오류"
                  : "저장 완료"}
          </span>
        </div>
        <p style={{ fontSize: 13, color: "#5d6475", lineHeight: 1.45 }}>
          정적 웹사이트라 서버 동기화 없이, 사진·스티커·배경 이미지와 일기·캘린더·공부 기록 및 설정을 이 브라우저 저장소에 자동 저장합니다. 같은 기기에서도 다른 브라우저나 시크릿 모드, 사이트 주소가 바뀐 경우에는 공유되지 않으니 브라우저 데이터를 지우기 전 백업 파일을 저장해 주세요.
        </p>
        {storageError && (
          <p role="alert" className="panel-sub-desc">
            자동 저장을 사용할 수 없습니다: {storageError}
          </p>
        )}
      </div>

      <div className="ux-card">
        <div className="ux-card-head">
          <span className="ux-card-title">전체 데이터 백업 및 복원</span>
        </div>
        <p className="panel-sub-desc">
          과목, 공부 기록, 할 일, 꾸미기와 사진, 일기, 캘린더, 테마, 위젯 배치와 알람 설정이 포함됩니다. 사용자 지정 알람음 오디오 파일은 포함되지 않습니다.
        </p>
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
