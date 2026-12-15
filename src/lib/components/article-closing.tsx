import "./article-closing.css";

export function ArticleClosing(props: { image?: string; text?: string }) {
  return (
    <div class="closing-message">
      <img
        alt=""
        height="128"
        src={props.image ?? "/images/chick-penguin.png"}
        width="90"
      />
      <p>{props.text}</p>
    </div>
  );
}
