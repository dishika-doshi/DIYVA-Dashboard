import { useRecoilState } from "recoil";
import { activeProjectAtom } from "../../State/workflow";

export function useActiveProject() {
  const [active, setActive] = useRecoilState(activeProjectAtom);
  return {
    projectId: active?.id || null,
    projectName: active?.name || "",
    select: (project) =>
      setActive({ id: project.project_id, name: project.project_name || "Untitled project" }),
    clear: () => setActive(null),
  };
}
