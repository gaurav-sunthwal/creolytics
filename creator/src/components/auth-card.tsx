import styles from "./auth.module.css";

export const AuthCard = ({ children }: { children: React.ReactNode }) => <div className={styles.frame}><div className={styles.card}>{children}</div></div>;
