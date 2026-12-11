import { collection, doc, onSnapshot, setDoc, type Unsubscribe } from "firebase/firestore";
import { moveSocialToTrash } from './socialTrash';
import { firebaseAuth, firestore, requireFirebaseUser } from "./firebase";
import { STUDYFLOW_ADMIN_EMAIL } from "./contentAdmin";

export interface SupportReport {
  id: string;
  userId: string;
  userEmail: string;
  category: string;
  title: string;
  description: string;
  steps: string;
  expected: string;
  severity: "low" | "medium" | "high" | "critical";
  frequency: "once" | "sometimes" | "always";
  imageData?: string;
  appVersion: string;
  userAgent: string;
  createdAt: string;
}

const reportsCollection = collection(firestore, "supportReports");

export async function submitSupportReport(input: Omit<SupportReport, "id" | "userId" | "userEmail" | "createdAt">) {
  const user = await requireFirebaseUser();
  const report: SupportReport = {
    ...input,
    id: crypto.randomUUID(),
    userId: user.uid,
    userEmail: user.email ?? "",
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(reportsCollection, report.id), report);
  return report;
}

export function subscribeSupportReports(onChange: (items: SupportReport[]) => void, onError?: (message: string) => void): Unsubscribe {
  if (firebaseAuth.currentUser?.email?.toLowerCase() !== STUDYFLOW_ADMIN_EMAIL) { onChange([]); return () => undefined; }
  return onSnapshot(reportsCollection, (snapshot) => {
    const items = snapshot.docs.filter(item => !item.data().deletedAt).map((item) => item.data() as SupportReport).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    onChange(items);
  }, (error) => onError?.(error.message));
}

export async function deleteSupportReport(id: string) {
  if (firebaseAuth.currentUser?.email?.toLowerCase() !== STUDYFLOW_ADMIN_EMAIL) throw new Error("Недостаточно прав");
  await moveSocialToTrash('report', id, id);
}
