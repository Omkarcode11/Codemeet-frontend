"use client";

import { useEffect, useRef } from "react";
import io, { Socket } from "socket.io-client";

export default function RoomPage() {
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const roomId = "room1";

  useEffect(() => {
    // ✅ Create socket inside effect
    const socket = io("http://localhost:3005");
    socketRef.current = socket;

    // Initialize media and setup peer connection
    const setup = async () => {
      await initMedia();
      socket.emit("join-room", roomId);
    };

    setup();

    socket.on("user-joined", async (userId: string) => {
      console.log(`User ${userId} joined, initiating offer`);
      await createOffer();
    });

    socket.on("offer", async (offer) => {
      console.log("Received offer");
      if (!peerRef.current) return;
      await peerRef.current.setRemoteDescription(
        new RTCSessionDescription(offer),
      );
      const answer = await peerRef.current.createAnswer();
      await peerRef.current.setLocalDescription(answer);
      socket.emit("answer", { roomId, answer });
    });

    socket.on("answer", async (answer) => {
      console.log("Received answer");
      if (!peerRef.current) return;
      await peerRef.current.setRemoteDescription(
        new RTCSessionDescription(answer),
      );
    });

    socket.on("ice-candidate", async (candidate) => {
      console.log("Received ICE candidate");
      try {
        if (peerRef.current) {
          await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        }
      } catch (err) {
        console.error("ICE error:", err);
      }
    });

    return () => {
      socket.disconnect();
      if (peerRef.current) {
        peerRef.current.close();
      }
    };
  }, []);

  async function initMedia() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      if (localVideo.current) {
        localVideo.current.srcObject = stream;
      }

      const peer = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });

      peerRef.current = peer;

      stream.getTracks().forEach((track) => {
        peer.addTrack(track, stream);
      });

      peer.ontrack = (event) => {
        console.log("Received remote track");
        if (remoteVideo.current) {
          remoteVideo.current.srcObject = event.streams[0];
        }
      };

      peer.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          console.log("Sending ICE candidate");
          socketRef.current.emit("ice-candidate", {
            roomId,
            candidate: event.candidate,
          });
        }
      };
    } catch (error) {
      console.error("Error accessing media devices:", error);
    }
  }

  async function createOffer() {
    if (!peerRef.current || !socketRef.current) return;

    try {
      const offer = await peerRef.current.createOffer();
      await peerRef.current.setLocalDescription(offer);
      socketRef.current.emit("offer", { roomId, offer });
      console.log("Sent offer");
    } catch (error) {
      console.error("Error creating offer:", error);
    }
  }

  return (
    <div>
      <h1>WebRTC Room</h1>

      <div style={{ display: "flex", gap: "20px" }}>
        <video
          id="local-video"
          ref={localVideo}
          autoPlay
          playsInline
          muted
          width="300"
          controls
        />
        <video
          id="remote-video"
          ref={remoteVideo}
          autoPlay
          playsInline
          width="300"
          controls
        />
      </div>
    </div>
  );
}
