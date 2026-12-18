import React, { useState } from 'react';
import { Video, Upload, AlertTriangle, ShieldAlert, CheckCircle2, RefreshCw, Eye } from 'lucide-react';
import { api } from '../services/api';

export default function VideoInspectionPage() {
  const [videoFile, setVideoFile] = useState(null);
  const [busId, setBusId] = useState("BUS_0042");
  const [position, setPosition] = useState("RR");
  const [frameInterval, setFrameInterval] = useState(15);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  const handleVideoUpload = async (e) => {
    e.preventDefault();
    if (!videoFile) {
      setError("Please select a video file first.");
      return;
    }
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", videoFile);
    formData.append("bus_id", busId);
    formData.append("tyre_position", position);
    formData.append("frame_interval", frameInterval);

    try {
      const res = await api.videoInspection(formData);
      setReport(res);
    } catch (err) {
      setError(err.message || "Failed to process video inspection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-bold text-white">Video-Based Continuous Tyre Inspection</h2>
        <p className="text-xs text-slate-400">
          Upload 360-degree tyre inspection video. Frames are sampled via OpenCV, preprocessed, and aggregated with human-review triggers on any detected defect.
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3.5 text-xs text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Form & Upload */}
      <form onSubmit={handleVideoUpload} className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Target Bus ID</label>
            <input
              type="text"
              value={busId}
              onChange={(e) => setBusId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Tyre Position</label>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
            >
              <option value="FL">FL (Front Left)</option>
              <option value="FR">FR (Front Right)</option>
              <option value="RL">RL (Rear Left Outer)</option>
              <option value="RLL">RLL (Rear Left Inner)</option>
              <option value="RR">RR (Rear Right Outer)</option>
              <option value="RRR">RRR (Rear Right Inner)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Frame Sampling Interval</label>
            <select
              value={frameInterval}
              onChange={(e) => setFrameInterval(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
            >
              <option value={10}>Every 10 frames (~0.33 sec)</option>
              <option value={15}>Every 15 frames (~0.50 sec - Recommended)</option>
              <option value={30}>Every 30 frames (~1.00 sec)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Select Video (.mp4, .mov, .webm)</label>
            <input
              type="file"
              accept=".mp4,.mov,.avi,.webm"
              onChange={(e) => { setVideoFile(e.target.files[0]); setReport(null); }}
              className="w-full text-xs text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:bg-blue-600 file:text-white file:font-semibold hover:file:bg-blue-500 cursor-pointer"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !videoFile}
          className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-bold text-xs rounded-lg shadow transition flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Extracting Frames with OpenCV & Running Neural Classifier...</span>
            </>
          ) : (
            <>
              <Video className="w-3.5 h-3.5" />
              <span>Upload & Analyze Video</span>
            </>
          )}
        </button>
      </form>

      {/* Video Inspection Report */}
      {report && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-5 animate-fade-in">
          {/* Header Verdict */}
          <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-4 gap-3">
            <div>
              <span className="text-xs font-mono text-slate-400">Inspection ID: {report.inspection_id}</span>
              <h3 className="text-base font-bold text-white mt-0.5">Video Aggregated Safety Verdict</h3>
            </div>
            <div className={`px-4 py-1.5 rounded-lg border font-bold text-xs flex items-center gap-2 ${
              report.overall_classification === 'DEFECTIVE'
                ? 'bg-red-500/10 text-red-400 border-red-500/30'
                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
            }`}>
              {report.overall_classification === 'DEFECTIVE' ? <ShieldAlert className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{report.overall_status}</span>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-500 block uppercase font-mono">Frames Extracted</span>
              <span className="text-lg font-bold text-white font-mono">{report.total_frames_extracted}</span>
            </div>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-500 block uppercase font-mono">Good Frames</span>
              <span className="text-lg font-bold text-emerald-400 font-mono">{report.good_frames_count}</span>
            </div>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-500 block uppercase font-mono">Defective Frames</span>
              <span className="text-lg font-bold text-red-400 font-mono">{report.defective_frames_count}</span>
            </div>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-500 block uppercase font-mono">Video Duration</span>
              <span className="text-lg font-bold text-blue-400 font-mono">{report.video_duration_seconds}s</span>
            </div>
          </div>

          {/* Critical Aggregation Rule Banner */}
          <div className={`p-4 rounded-xl border text-xs ${
            report.overall_classification === 'DEFECTIVE'
              ? 'bg-red-500/10 border-red-500/30 text-red-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          }`}>
            <div className="font-bold mb-1">Aggregation Rule Applied:</div>
            <div>{report.recommendation}</div>
          </div>

          {/* Keyframe Thumbnails Grid */}
          {report.frames && report.frames.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase font-mono">Sampled Video Keyframes</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {report.frames.map((frame, idx) => (
                  <div key={idx} className="bg-slate-950 rounded-lg p-2 border border-slate-800 text-center space-y-1.5">
                    <img src={frame.frame_url} alt={`Frame ${idx}`} className="w-full h-20 object-cover rounded" />
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-slate-400">{frame.timestamp_sec}s</span>
                      <span className={`px-1 rounded font-bold ${
                        frame.classification === 'GOOD' ? 'text-emerald-400' : 'text-red-400'
                      }`}>
                        {frame.classification}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
