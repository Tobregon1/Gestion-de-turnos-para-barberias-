import { ImageResponse } from "next/og";

export const size = {
  width: 512,
  height: 512,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0c0b0a",
          border: "24px solid #c8963e",
          borderRadius: "108px",
          color: "#f5efe6",
        }}
      >
        <div
          style={{
            fontSize: 210,
            fontWeight: 700,
            color: "#c8963e",
            letterSpacing: "-0.04em",
            lineHeight: 1,
          }}
        >
          BC
        </div>
        <div
          style={{
            fontSize: 42,
            letterSpacing: "0.28em",
            color: "#f5efe6",
            marginTop: 14,
          }}
        >
          CLUB
        </div>
      </div>
    ),
    { ...size }
  );
}
