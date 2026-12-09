import { WearGuideHub, hubMetadata } from "../components/WearGuideHub";

export const metadata = hubMetadata("dress-code");

export default function Page() {
  return <WearGuideHub kind="dress-code" />;
}
