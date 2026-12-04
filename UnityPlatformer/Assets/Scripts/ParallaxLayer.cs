using UnityEngine;

// Run after CameraFollow so each layer responds to the camera's latest position.
[DefaultExecutionOrder(100)]
public class ParallaxLayer : MonoBehaviour
{
    public Transform cameraTarget;
    [Range(0f, 1f)] public float depth = 0.2f;
    private Vector3 startPosition;
    private Vector3 cameraStart;

    void Start()
    {
        startPosition = transform.position;
        if (cameraTarget != null) cameraStart = cameraTarget.position;
    }

    void LateUpdate()
    {
        if (cameraTarget == null) return;
        float cameraMovement = cameraTarget.position.x - cameraStart.x;
        transform.position = startPosition + Vector3.right * (cameraMovement * (1f - depth));
    }
}
