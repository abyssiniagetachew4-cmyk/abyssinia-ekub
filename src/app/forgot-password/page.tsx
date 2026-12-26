import RecoveryForm from "./recovery-form";

export default function Recovery() {
  return <RecoveryForm delivery={!!(process.env.RESEND_API_KEY && process.env.RESET_FROM)}/>;
}