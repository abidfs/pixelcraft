import type { ToolId } from "./tools";

export type ToolFaq = {
  question: string;
  answer: string;
};

export const toolFaqs: Partial<Record<ToolId, readonly ToolFaq[]>> = {
  compress: [
    {
      question: "How do I compress an image?",
      answer: "Choose Compress image, add one or more image files with the file picker or by dropping them into the workspace, then select Process. Save each finished file from the results list."
    },
    {
      question: "How can I make the file smaller?",
      answer: "In Fine-tune, lower Quality and choose WebP or JPEG. Compare the output size shown in the results with the preview before saving."
    },
    {
      question: "Does the quality slider affect PNG?",
      answer: "No. PNG is lossless, so the quality slider applies only to JPEG and WebP. Choose WebP or JPEG if you want lossy compression."
    },
    {
      question: "Can I compress several images together?",
      answer: "Yes. Add multiple images before selecting Process. The same quality and output-format settings are applied to each image, and you can save the results individually or use Download all."
    },
    {
      question: "Where are my images processed?",
      answer: "The browser encodes each image on your device. Pixelcraft does not upload the image bytes; supported output formats can still depend on the browser."
    }
  ],
  resize: [
    {
      question: "How do I resize an image to exact dimensions?",
      answer: "Add an image, enter the desired Width and Height in pixels under Fine-tune, and select Process. Save the processed result from the results list."
    },
    {
      question: "How do I keep the original proportions?",
      answer: "Leave Keep aspect ratio enabled and set the width. The height is calculated from each image's proportions; turn the option off to set width and height independently."
    },
    {
      question: "Can I resize a batch of images?",
      answer: "Yes. Add several images together and process them in one batch. The selected width and aspect-ratio setting are applied to each image."
    },
    {
      question: "What dimensions can I enter?",
      answer: "Enter positive width and height values in pixels. The controls support dimensions up to 12,000 pixels; when aspect ratio is enabled, the height is calculated automatically."
    },
    {
      question: "Does resizing replace my original file?",
      answer: "No. The original remains unchanged. Process the image, then save the new output using its Save link."
    }
  ],
  crop: [
    {
      question: "How do I crop an image?",
      answer: "Add an image and use Left, Top, Width, and Height under Fine-tune to define the crop rectangle as percentages of the image. Select Process, then save the result."
    },
    {
      question: "What do the crop percentages mean?",
      answer: "Left and Top set where the rectangle begins from the image's upper-left corner. Width and Height set how much of the image to keep, each as a percentage."
    },
    {
      question: "Can I crop several images at once?",
      answer: "Yes. Add multiple images and process them together. The same percentage-based crop rectangle is applied to each image, so it works best when their compositions are similar."
    },
    {
      question: "What if the crop rectangle extends beyond an image?",
      answer: "Crop values are constrained to each image's bounds during processing. Keep Left plus Width and Top plus Height within 100% for a predictable crop."
    },
    {
      question: "Will cropping change my original image?",
      answer: "No. Pixelcraft creates a separate processed output. Use Save on the result to download the cropped image."
    }
  ],
  convert: [
    {
      question: "How do I convert an image to another format?",
      answer: "Add a JPG or JPEG image, choose an output in the Convert to menu, adjust any format-specific options, and select Process. Save the converted file from the results."
    },
    {
      question: "Which output formats are available?",
      answer: "Choose PNG, WebP, JPEG, GIF, or SVG. SVG output embeds a raster image; it does not vectorize the artwork."
    },
    {
      question: "How do I preserve transparency?",
      answer: "Choose PNG or WebP to retain transparency. JPEG does not support transparency, so choose a background color in its settings to fill transparent pixels."
    },
    {
      question: "What should I know about GIF conversion?",
      answer: "GIF supports up to 256 colors and binary transparency. Its color-detail setting adjusts palette detail; it does not create an animated GIF."
    },
    {
      question: "What does the quality control do?",
      answer: "Quality adjusts WebP or JPEG compression, the GIF palette detail, or the embedded JPEG quality for SVG when applicable. PNG exports losslessly and does not show a quality control."
    }
  ],
  rotate: [
    {
      question: "How do I rotate an image?",
      answer: "Add an image and choose No rotation, 90° clockwise, 180°, or 90° counter-clockwise from the Rotation menu. Select Process and save the result."
    },
    {
      question: "How do I flip an image?",
      answer: "Use Flip horizontally to mirror left and right, or Flip vertically to mirror top and bottom. Process the image to create the flipped output."
    },
    {
      question: "Can I rotate and flip in the same edit?",
      answer: "Yes. Choose a rotation and enable either or both flip settings before selecting Process."
    },
    {
      question: "Can I rotate several images together?",
      answer: "Yes. Add multiple images first; the selected rotation and flip settings are applied to each image in the batch."
    },
    {
      question: "Will rotation overwrite the original?",
      answer: "No. Your original stays as it is. Save the processed result separately from the results list."
    }
  ],
  watermark: [
    {
      question: "How do I add a text watermark?",
      answer: "Add an image, enter up to 100 characters in Watermark text, and select Process. The default watermark text can be replaced or cleared."
    },
    {
      question: "How do I place the watermark?",
      answer: "Drag the watermark over the image preview, or enter Position X and Position Y percentages under Fine-tune. The coordinates are measured across the image."
    },
    {
      question: "How do I change watermark visibility and size?",
      answer: "Adjust Opacity to make the text more or less visible and set Text size as a percentage of the image. Preview your placement before processing."
    },
    {
      question: "Can I watermark several images in one batch?",
      answer: "Yes. Add multiple images and process them together. The same text, opacity, size, and position settings are applied to every image."
    },
    {
      question: "Does adding a watermark alter the original file?",
      answer: "No. Pixelcraft generates a separate result in your browser. Save the processed image to keep the watermarked copy."
    }
  ],
  blur: [
    {
      question: "How do I blur just part of an image?",
      answer: "Add an image, select Blur as the Effect, and set Left, Top, Width, and Height to outline a region in percentages. Select Process to create the result."
    },
    {
      question: "How do I pixelate a region instead?",
      answer: "Choose Pixelate in the Effect menu. Adjust Pixel size, then set the region with its percentage fields or move and resize the highlighted region in the preview."
    },
    {
      question: "How do I move or resize the affected area?",
      answer: "Drag inside the highlighted region to move it. Drag its handles to resize it, or edit the Left, Top, Width, and Height values directly."
    },
    {
      question: "Can I control blur strength or pixel size?",
      answer: "Yes. Adjust Blur strength when Blur is selected, or Pixel size when Pixelate is selected. Preview the region, then process the image."
    },
    {
      question: "Can I apply the same effect to several images?",
      answer: "Yes. Add multiple images before processing. The same effect, strength, and percentage-based region are used for each image."
    }
  ],
  edit: [
    {
      question: "How do I adjust brightness, contrast, or color?",
      answer: "Add an image and adjust Brightness, Contrast, or Saturation in Fine-tune. Review the preview, then select Process and save the finished image."
    },
    {
      question: "How do I add a frame?",
      answer: "Choose a Frame preset such as Classic border, Polaroid, Double line, Film strip, or Rounded corners. Set its thickness and color; rounded corners can be adjusted where supported."
    },
    {
      question: "How do I add and customize a sticker?",
      answer: "Choose a sticker button to add it, then drag it on the preview. Select the layer to change its size, rotation, and color, or remove it."
    },
    {
      question: "Can I add my own text to a photo?",
      answer: "Enter text in Overlay text and select Add text layer. Select the new layer to customize it, and drag it on the preview to position it."
    },
    {
      question: "How do I save my edited image?",
      answer: "After adjusting the image and any frames or layers, select Process. Save the separate output from the results list; the original file is not overwritten."
    }
  ],
  meme: [
    {
      question: "How do I make a meme?",
      answer: "Add an image, replace the Top caption and Bottom caption text, and select Process. Save the finished image from the results list."
    },
    {
      question: "Can I use only one caption?",
      answer: "Yes. Leave either caption field empty to omit that line, or clear both fields if you want an image without meme text."
    },
    {
      question: "How do I move the captions?",
      answer: "Drag either caption on the preview, or adjust its X and Y percentage values under Fine-tune. Top and bottom captions have separate position controls."
    },
    {
      question: "How do I change the caption size?",
      answer: "Set Text size as a percentage in Fine-tune. Check the preview and adjust the value before processing."
    },
    {
      question: "Can I make memes from several images?",
      answer: "Yes. Add multiple images and process them together. The same two captions, size, and positions are applied to every image."
    }
  ],
  "html-to-image": [
    {
      question: "How do I create an image from HTML and CSS?",
      answer: "Open HTML editor, edit the starter markup and styles in HTML and CSS, then review the Live preview. Use inline CSS and data URLs for assets."
    },
    {
      question: "How do I preview a public webpage?",
      answer: "Choose Webpage URL, enter a public URL, and select Preview URL. The page loads directly in a sandboxed frame in your browser; some sites block embedding."
    },
    {
      question: "Can the HTML preview run scripts or load external assets?",
      answer: "No. Scripts, forms, and external assets are disabled in the HTML editor preview. Use inline styles and data URLs; scripts are not executed."
    },
    {
      question: "How do I download my design?",
      answer: "With HTML editor selected, choose Download JPG or Download SVG above the preview. JPG is exported at 1200 × 800 pixels; SVG contains embedded HTML as raster-compatible content, not vectorized artwork. For a Webpage URL preview, use Capture & download JPG instead; URL previews do not have an SVG export."
    },
    {
      question: "How do I save a webpage URL preview?",
      answer: "Load the page in Webpage URL mode, keep its preview visible, and select Capture & download JPG. In the browser's screen-capture prompt, explicitly allow capture and choose the current Pixelcraft browser tab. The visible preview is captured locally and downloaded as a 1200 × 800 JPG; it is not uploaded. This requires browser support for tab capture in a secure context. If you cancel or deny permission, or choose a non-browser surface, no image is saved. URL previews are raster-only and cannot be exported as SVG."
    }
  ]
};

export function getToolFaqPath(id: ToolId): string {
  return `/faq#${id}-faq`;
}
