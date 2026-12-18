import React from "react";

type SvgProps = Record<string, unknown> & { children?: React.ReactNode };

function makeSvgTag(tag: string) {
  return function SvgTag({ children, ...rest }: SvgProps) {
    return React.createElement(tag, rest, children);
  };
}

export const Svg = makeSvgTag("svg");
export const G = makeSvgTag("g");
export const Path = makeSvgTag("path");
export const Circle = makeSvgTag("circle");
export const Rect = makeSvgTag("rect");
export const Line = makeSvgTag("line");
export const Polyline = makeSvgTag("polyline");
export const Polygon = makeSvgTag("polygon");
export const Ellipse = makeSvgTag("ellipse");
export const Defs = makeSvgTag("defs");
export const LinearGradient = makeSvgTag("linearGradient");
export const Stop = makeSvgTag("stop");
export const Text = makeSvgTag("text");

export default Svg;
