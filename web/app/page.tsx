import ReviewQueue from "@/components/review/ReviewQueue";
import styles from "./page.module.css";

export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>小3向け 英単語 発音トレーナー（試作）</h1>
        <p>
          お手本を聞き、発音し、AIフィードバックで復習を重ねる学習ループのプロトタイプです。
          まずは復習キューと採点記録の流れを確認しましょう。
        </p>
      </header>
      <main className={styles.main}>
        <ReviewQueue />
      </main>
    </div>
  );
}
