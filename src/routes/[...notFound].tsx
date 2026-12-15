import { httpStatus } from "@solidjs/web";
import { ErrorPage } from "../lib/components/error-page";

export const route = {
  info: { isError: true },
};

export default function NotFoundPage() {
  httpStatus(404);
  return <ErrorPage code="NOT_FOUND" message="ページが見つかりません。" />;
}
