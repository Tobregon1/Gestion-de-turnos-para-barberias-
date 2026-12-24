import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0c0b0a",
          border: "10px solid #c8963e",
          borderRadius: "38px",
          color: "#c8963e",
          fontSize: 82,
          fontWeight: 700,
          letterSpacing: "-0.04em",
        }}
      >
        BC
      </div>
    ),
    { ...size }
  );
}
