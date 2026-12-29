import { Panel } from "@/components/biz/biz-shell";
import { Empty } from "./chips";

export function NoOperator() {
  return (
    <Panel>
      <Empty
        title="No approved operator account"
        body="Sign in with an approved transport operator account, or apply to list your company with JMS."
      />
    </Panel>
  );
}
