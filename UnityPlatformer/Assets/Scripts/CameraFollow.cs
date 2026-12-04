using UnityEngine;

public class CameraFollow : MonoBehaviour
{
    public Transform target;
    void LateUpdate()
    {
        if (target == null) return;
        transform.position = new Vector3(Mathf.Max(0f, target.position.x), 1.5f, -10f);
    }
}
