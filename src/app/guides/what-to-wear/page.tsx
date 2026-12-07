import { WearGuideHub, hubMetadata } from "../components/WearGuideHub";

export const metadata = hubMetadata("weather");

export default function Page() {
  return <WearGuideHub kind="weather" />;
}
