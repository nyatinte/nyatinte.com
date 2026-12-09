import "./log-article-title.css";

export function LogArticleTitle(props: {
  href: string;
  title: string;
  transitionName?: string;
}) {
  return (
    <h2
      style={
        props.transitionName
          ? { "view-transition-name": props.transitionName }
          : undefined
      }
    >
      <a href={props.href}>{props.title}</a>
    </h2>
  );
}
